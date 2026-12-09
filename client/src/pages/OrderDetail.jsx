import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import Banner from '../components/Banner.jsx';
import ConfirmButton from '../components/ConfirmButton.jsx';
import Empty from '../components/Empty.jsx';
import Field from '../components/Field.jsx';
import OrderChat from '../components/OrderChat.jsx';
import { StatusPill } from '../components/OrderRow.jsx';
import { RowSkeletons } from '../components/Skeleton.jsx';
import { formatAddress } from '../components/AddressPicker.jsx';
import { actionLabel, clock, dayTime, isLate, nextSteps, OPEN, statusLabel, stepsOf, toDate, toInput } from '../orderSteps.js';

const REFRESH_MS = 15000; // open orders refresh themselves, so the customer sees each step without reloading

// One order: where it is on its way to the customer, what's in it, payment, rating and chat.
export default function OrderDetail({ user }) {
  const { id } = useParams();
  const placed = useLocation().state?.placed;
  const [order, setOrder] = useState(undefined); // undefined = loading, null = not found
  const [error, setError] = useState('');
  const load = () => api(`/orders/${id}`).then(setOrder).catch((e) => { setOrder(null); setError(e.message); });
  useEffect(() => { load(); }, [id]);
  useEffect(() => {
    if (!order || !OPEN.includes(order.status)) return;
    const t = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [order?.status, id]);

  async function act(path, body) {
    try { await api(`/orders/${id}/${path}`, { method: 'PATCH', body }); await load(); setError(''); return true; }
    catch (e) { setError(e.message); return false; }
  }

  if (order === undefined) return <RowSkeletons />;
  if (order === null) return <Empty title="Order not found">{error} <Link to="/orders">Back to your orders</Link></Empty>;

  const isProvider = user.user_type === 'provider';
  const time = (t) => t?.slice(0, 5);

  return (
    <>
      {placed && <Banner msg={{ text: `Order placed. ${order.store_name} will accept it soon.` }} />}
      {error && <Banner msg={{ error: true, text: error }} onClose={() => setError('')} />}
      <div className="pagehead order-head">
        <div>
          <p className="eyebrow"><Link to="/orders">Orders</Link> / #{order.order_id}</p>
          <h1>{isProvider ? order.customer_name : order.store_name}</h1>
          <p className="muted">Placed {dayTime(order.order_date)} · {order.needs_delivery ? 'Home delivery' : 'Home service'}</p>
        </div>
        <StatusPill order={order} />
      </div>

      <StatusHero order={order} isProvider={isProvider} />
      {order.status !== 'cancelled' && <Steps order={order} />}

      {isProvider
        ? <ProviderActions order={order} act={act} />
        : order.next.includes('cancelled') && (
          <div className="order-actions">
            <ConfirmButton className="btn ghost" question="Cancel this order?" yes="Cancel order"
              onConfirm={() => act('status', { status: 'cancelled', note: 'Cancelled by the customer' })}>Cancel order</ConfirmButton>
            <small className="muted">You can cancel until {order.store_name} accepts it.</small>
          </div>
        )}

      <div className="checkout">
        <div className="checkout-main">
          <section className="panel">
            <h2>Items</h2>
            <div className="lines">
              {order.items.map((it) => (
                <div className="line" key={it.order_item_id}>
                  <div className="line-info">
                    <strong>{it.title ?? 'Item no longer listed'}</strong>
                    <small className="muted">
                      {it.item_type === 'service'
                        ? (it.slot_date ? `${new Date(it.slot_date).toLocaleDateString()} · ${time(it.start_time)}–${time(it.end_time)}` : 'No time booked')
                        : `${it.quantity} × ${it.unit_price} EGP`}
                    </small>
                  </div>
                  <span className="mono line-total">{it.sub_total} EGP</span>
                </div>
              ))}
            </div>
            {order.special_instruction && <p className="note"><strong>Note:</strong> {order.special_instruction}</p>}
          </section>

          {!isProvider && order.status === 'completed' && <Review order={order} reload={load} setError={setError} />}

          <OrderChat order={order} user={user} onError={setError} />

          <section className="panel">
            <h2>Activity</h2>
            <ol className="activity">
              {order.history.map((h, i) => (
                <li key={i} className={h.status}>
                  <span className="activity-dot" />
                  <div>
                    <strong>{statusLabel(h.status, order.needs_delivery)}</strong>
                    <small className="muted">{dayTime(h.changed_at)}{h.changed_by_name && ` · by ${h.changed_by_name}`}</small>
                    {h.note && <p>{h.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="panel summary">
          <h2>Summary</h2>
          <dl>
            <div><dt>Subtotal</dt><dd className="mono">{order.sub_total_amount} EGP</dd></div>
            <div><dt>Delivery</dt><dd className="mono">{Number(order.delivery_fee) ? `${order.delivery_fee} EGP` : 'Free'}</dd></div>
            <div className="total"><dt>Total</dt><dd className="mono">{order.total_amount} EGP</dd></div>
          </dl>
          <Payment order={order} isProvider={isProvider} />
          {order.street_address && <><h3>{order.needs_delivery ? 'Deliver to' : 'Address'}</h3><p className="muted">{formatAddress(order)}</p></>}
          {isProvider && order.customer_phone && <><h3>Customer phone</h3><p><a className="mono" href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></p></>}
          {!isProvider && order.provider_phone && order.status !== 'pending' && order.status !== 'cancelled' && (
            <><h3>{order.store_name}</h3><p><a className="mono" href={`tel:${order.provider_phone}`}>{order.provider_phone}</a></p></>
          )}
        </aside>
      </div>
    </>
  );
}

// The big line at the top: what is happening now, in words, with the expected time.
function StatusHero({ order, isProvider }) {
  const shop = order.store_name;
  const eta = order.estimated_delivery;
  const late = isLate(order);
  const lastAt = order.history.at(-1)?.changed_at;
  const cancelNote = order.history.findLast((h) => h.status === 'cancelled')?.note;
  const msg = {
    pending: isProvider ? 'New order. Accept it to start.' : `Waiting for ${shop} to accept your order.`,
    accepted: isProvider ? 'Accepted. Start when you are ready.' : `${shop} accepted your order.`,
    in_progress: order.needs_delivery
      ? (isProvider ? 'Preparing. Mark it out for delivery when you leave.' : `${shop} is preparing your order.`)
      : (isProvider ? 'Service in progress.' : `${shop} is working on your service.`),
    out_for_delivery: isProvider ? `On the way to ${order.customer_name}.` : `${shop} is on the way to you.`,
    completed: order.needs_delivery ? `Delivered ${lastAt ? dayTime(lastAt) : ''}.` : `Done ${lastAt ? dayTime(lastAt) : ''}.`,
    cancelled: `Cancelled${cancelNote ? `: ${cancelNote}` : '.'}`,
  }[order.status];
  return (
    <section className={`status-hero ${order.status}${late ? ' late' : ''}`} aria-live="polite">
      <strong>{msg}</strong>
      {OPEN.includes(order.status) && (eta
        ? <span>{late ? `Late. It was expected ${dayTime(eta)}.` : `${order.needs_delivery ? 'Expected' : 'Due'} ${dayTime(eta)}`}</span>
        : order.status !== 'pending' && <span className="muted">{isProvider ? 'Set an expected time below so the customer knows when.' : 'No time given yet.'}</span>)}
    </section>
  );
}

// Step bar with the time each step was reached.
function Steps({ order }) {
  const steps = stepsOf(order);
  const reached = steps.indexOf(order.status);
  const at = (s) => order.history.find((h) => h.status === s)?.changed_at;
  return (
    <ol className="timeline" style={{ '--steps': steps.length }}>
      {steps.map((s, i) => (
        <li key={s} className={`${i <= reached ? 'done' : ''}${i === reached ? ' now' : ''}`}>
          <span />{statusLabel(s, order.needs_delivery)}
          {i <= reached && at(s) && <small>{clock(at(s))}</small>}
        </li>
      ))}
    </ol>
  );
}

// Provider: the next step (with the expected time when accepting/preparing), change the time, or cancel with a reason.
function ProviderActions({ order, act }) {
  const [eta, setEta] = useState(() => (order.estimated_delivery ? order.estimated_delivery.slice(0, 16).replace(' ', 'T') : toInput(new Date(Date.now() + 60 * 60000))));
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const forward = order.next.filter((s) => s !== 'cancelled');
  const canCancel = order.next.includes('cancelled');
  if (!OPEN.includes(order.status)) return null;

  const run = async (fn) => { setBusy(true); await fn(); setBusy(false); };
  const asksTime = (s) => s === 'accepted' || s === 'in_progress';
  const etaChanged = eta && eta !== order.estimated_delivery?.slice(0, 16).replace(' ', 'T');
  const tooEarly = eta && toDate(eta.replace('T', ' ')) < new Date();

  return (
    <section className="panel order-actions provider">
      <div className="eta-row">
        <Field label={order.needs_delivery ? 'Expected delivery time' : 'Expected finish time'} hint={tooEarly ? 'This time has already passed' : 'The customer sees this'}>
          <input type="datetime-local" value={eta} onChange={(e) => setEta(e.target.value)} />
        </Field>
        {order.status !== 'pending' && etaChanged && (
          <button className="btn ghost" disabled={busy} onClick={() => run(() => act('estimate', { estimated_delivery: eta }))}>Save time</button>
        )}
      </div>
      <div className="row-actions">
        {forward.map((s) => (
          <button key={s} className="btn" disabled={busy}
            onClick={() => run(() => act('status', { status: s, ...(asksTime(s) && eta ? { estimated_delivery: eta } : {}) }))}>
            {actionLabel(s, order.needs_delivery)}
            {s === 'completed' && order.payment?.payment_status === 'pending' && ` · collected ${order.payment.amount} EGP`}
          </button>
        ))}
        {canCancel && !cancelling && <button className="btn ghost danger" onClick={() => setCancelling(true)}>Cancel order</button>}
      </div>
      {cancelling && (
        <form className="cancel-form" onSubmit={(e) => { e.preventDefault(); run(() => act('status', { status: 'cancelled', note: reason || 'Cancelled by the shop' })); }}>
          <Field label="Why are you cancelling?" hint="The customer sees this">
            <input value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Out of ingredients today" autoFocus />
          </Field>
          <button className="btn danger-solid" disabled={busy}>Cancel order</button>
          <button type="button" className="btn ghost" onClick={() => setCancelling(false)}>Keep it</button>
        </form>
      )}
    </section>
  );
}

const METHOD = { cash: 'Cash', card: 'Card' };
function Payment({ order, isProvider }) {
  const p = order.payment;
  if (!p) return null;
  const text = p.payment_status === 'success' ? `Paid by ${METHOD[p.payment_method].toLowerCase()}`
    : p.payment_status === 'failed' ? 'Payment failed'
    : order.status === 'cancelled' ? 'Not charged'
    : isProvider ? `Collect ${p.amount} EGP (${METHOD[p.payment_method].toLowerCase()}) at the door`
    : `Pay ${p.amount} EGP by ${METHOD[p.payment_method].toLowerCase()} ${order.needs_delivery ? 'when it arrives' : 'at the appointment'}`;
  return (
    <>
      <h3>Payment</h3>
      <p className={`pay ${order.status === 'cancelled' && p.payment_status === 'pending' ? '' : p.payment_status}`}>{text}</p>
    </>
  );
}

// Customer rates a completed order once; afterwards it shows what she wrote.
function Review({ order, reload, setError }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const r = order.review;
  if (r) {
    return (
      <section className="panel">
        <h2>Your rating</h2>
        <p className="stars" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<span>{'★'.repeat(5 - r.rating)}</span></p>
        {r.comment && <p className="muted">{r.comment}</p>}
      </section>
    );
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try { await api('/reviews', { method: 'POST', body: { order_id: order.order_id, rating, comment: comment || undefined } }); await reload(); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  return (
    <form className="panel review-form" onSubmit={submit}>
      <h2>How was it?</h2>
      <p className="muted">Rate {order.store_name}. Other customers see the average.</p>
      <div className="star-input" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>★</button>
        ))}
      </div>
      <Field label="Comment" hint="Optional">
        <textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <button className="btn" disabled={!rating || busy}>{busy ? 'Sending…' : 'Send rating'}</button>
    </form>
  );
}
