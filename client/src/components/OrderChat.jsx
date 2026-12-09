import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { dayTime } from '../orderSteps.js';

const REFRESH_MS = 5000;

// Messages between the order's customer and provider (one conversation per pair, shared by all their orders).
// The conversation is only created when the first message is sent.
export default function OrderChat({ order, user, onError }) {
  const [convId, setConvId] = useState(order.conversation_id);
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);
  const other = user.user_type === 'provider' ? order.customer_name : order.store_name;

  const load = (id = convId) => id && api(`/conversations/${id}/messages`).then(setMessages).catch(() => {});
  useEffect(() => { setConvId(order.conversation_id); }, [order.conversation_id]);
  useEffect(() => {
    if (!convId) return setMessages([]);
    load(convId);
    const t = setInterval(() => { if (!document.hidden) load(convId); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [convId]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [messages?.length]);

  async function send(e) {
    e.preventDefault();
    const message_text = text.trim();
    if (!message_text) return;
    setBusy(true);
    try {
      let id = convId;
      if (!id) { id = (await api(`/orders/${order.order_id}/chat`, { method: 'POST' })).conversation_id; setConvId(id); }
      await api(`/conversations/${id}/messages`, { method: 'POST', body: { message_text } });
      setText('');
      await load(id);
    } catch (err) { onError(err.message); }
    setBusy(false);
  }

  return (
    <section className="panel chat">
      <h2>Messages with {other}</h2>
      <div className="chat-list" ref={list} aria-live="polite">
        {messages === null ? <p className="muted">Loading…</p> : messages.length ? messages.map((m) => (
          <div key={m.message_id} className={`bubble${m.sender_id === user.user_id ? ' mine' : ''}`}>
            <p>{m.message_text}</p>
            <small>{dayTime(m.sent_at)}</small>
          </div>
        )) : <p className="muted">No messages yet. Ask about the order, the time or the address.</p>}
      </div>
      <form className="chat-form" onSubmit={send}>
        <input aria-label={`Message ${other}`} placeholder={`Message ${other}`} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
