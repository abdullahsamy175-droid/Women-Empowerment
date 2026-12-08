import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { DOC_TYPES } from '../../docTypes.js';
import Banner from '../../components/Banner.jsx';
import ConfirmButton from '../../components/ConfirmButton.jsx';
import Empty from '../../components/Empty.jsx';
import { Card, KIND, Kpi, OrdersTable, ProviderPill, StockCell, Who, date, egp, money, num } from './shared.jsx';

// What the admin can do in each state: [new status, button label, style, question to confirm or null]
const ACTIONS = {
  pending: [['accepted', 'Accept', 'btn'], ['rejected', 'Reject', 'btn ghost']],
  accepted: [['suspended', 'Suspend', 'btn ghost danger', 'Suspend this shop? Customers stop seeing her items.']],
  suspended: [['accepted', 'Reactivate', 'btn']],
  rejected: [['accepted', 'Accept', 'btn']],
};

export default function ProviderProfile({ data, reload, setError }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [docs, setDocs] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const p = data.providers.find((x) => x.provider_id === Number(id));

  useEffect(() => {
    if (p) api(`/documents?provider_id=${p.provider_id}`).then(setDocs).catch(() => setDocs([]));
  }, [id]);

  if (!p) return <Empty title="Provider not found">This provider may have been deleted. <Link to="/admin/providers">Back to providers</Link></Empty>;

  const rate = data.commission_rate;
  const orders = data.orders.filter((o) => o.provider_id === p.provider_id);
  const items = data.items.filter((i) => i.provider_id === p.provider_id);
  const m = money(orders, rate);

  async function setStatus(verification_status, label) {
    setBusy(true);
    try {
      await api(`/providers/${p.provider_id}/verification`, { method: 'PATCH', body: { verification_status } });
      await reload();
      setNotice(`${p.store_name}: ${label === 'Reject' ? 'rejected' : label === 'Suspend' ? 'suspended' : label === 'Reactivate' ? 'reactivated' : 'accepted'}.`);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try {
      await api(`/admin/providers/${p.provider_id}`, { method: 'DELETE' });
      await reload();
      navigate('/admin/providers', { replace: true });
    } catch (e) { setError(e.message); setBusy(false); }
  }

  const noDocs = docs && !docs.length;
  return (
    <div className="stack-y">
      <Link className="back" to="/admin/providers">← Providers</Link>

      <section className="panel profile">
        <span className="avatar xl">{p.store_name[0]}</span>
        <div className="profile-main">
          <div className="profile-title"><h1>{p.store_name}</h1><ProviderPill status={p.verification_status} /></div>
          <dl className="facts">
            <div><dt>Owner</dt><dd>{p.full_name}</dd></div>
            <div><dt>Email</dt><dd><a href={`mailto:${p.email}`}>{p.email}</a></dd></div>
            <div><dt>Phone</dt><dd className="mono">{p.phone_number ?? '–'}</dd></div>
            <div><dt>National ID</dt><dd className="mono">{p.national_id ?? '–'}</dd></div>
            <div><dt>Joined</dt><dd>{date(p.joined)}</dd></div>
            <div><dt>Rating</dt><dd>{p.rating ? `${p.rating.toFixed(1)} / 5` : 'No reviews'}</dd></div>
          </dl>
        </div>
        <div className="profile-actions">
          {ACTIONS[p.verification_status]?.map(([status, label, cls, question]) => {
            const needsConfirm = question || (status === 'accepted' && p.verification_status === 'pending' && noDocs);
            return needsConfirm
              ? <ConfirmButton key={status} className={cls} question={question ?? 'No documents. Accept anyway?'} yes={label} onConfirm={() => setStatus(status, label)}>{label}</ConfirmButton>
              : <button key={status} className={cls} disabled={busy} onClick={() => setStatus(status, label)}>{label}</button>;
          })}
          <ConfirmButton className="btn ghost danger" question={`Delete ${p.store_name}, her items and ${orders.length} ${orders.length === 1 ? 'order' : 'orders'}? This can't be undone.`} yes="Delete" onConfirm={remove}>Delete</ConfirmButton>
        </div>
      </section>
      <Banner msg={notice && { text: notice }} onClose={() => setNotice('')} />
      {p.verification_status === 'suspended' && <p className="note warn">This shop is suspended: customers can't see or order her items. Open orders can still be finished.</p>}

      <div className="kpis">
        <Kpi label="Sales" value={egp(m.gross)} note={`${m.completed} completed of ${m.orders} orders`} />
        <Kpi label="She earns" tone="provider" value={egp(m.providerEarnings)} note="Sales minus commission" />
        <Kpi label="Your commission" tone="commission" value={egp(m.commission)} note={`${Math.round(rate * 100)}% of completed subtotals`} />
        <Kpi label="Open orders" value={egp(m.openValue)} note={`${m.openCount} not finished yet`} />
      </div>

      <Card title="Verification documents" sub={docs ? `${docs.length} uploaded` : 'Loading'}>
        {docs === null ? <p className="muted">Loading…</p> : docs.length ? (
          <div className="doc-grid">
            {docs.map((d) => (
              <a key={d.document_id} className="doc-tile" href={d.file_url} target="_blank" rel="noreferrer">
                {/\.(jpe?g|png|webp)$/i.test(d.file_url) ? <img src={d.file_url} alt={DOC_TYPES[d.document_type]} onError={(e) => e.currentTarget.replaceWith(Object.assign(document.createElement('div'), { className: 'doc-file', textContent: 'File missing' }))} /> : <div className="doc-file">Open file</div>}
                <span>{DOC_TYPES[d.document_type] ?? d.document_type}</span>
              </a>
            ))}
          </div>
        ) : <p className="muted">No documents uploaded yet.</p>}
      </Card>

      <Card className="flush" title="Items in her shop" sub={`${num(items.length)} ${items.length === 1 ? 'item' : 'items'}`}>
        {items.length ? (
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr><th>Item</th><th>Type</th><th className="num">Price</th><th>Stock</th><th className="num">Sold</th><th>Added</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={`${i.kind}-${i.item_id}`}>
                    <td><Who name={i.title} img={i.image_url} /></td>
                    <td>{KIND[i.kind]}</td>
                    <td className="num mono">{egp(i.price)}{i.kind === 'service' && <small className="muted block">per booking</small>}</td>
                    <td><StockCell item={i} /></td>
                    <td className="num mono">{num(i.sold)}</td>
                    <td className="mono nowrap">{date(i.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted pad">{p.verification_status === 'accepted' ? 'No items yet.' : 'She can add items once she is accepted.'}</p>}
      </Card>

      <Card className="flush" title="Her orders" sub={`${num(orders.length)} in total`}>
        <OrdersTable orders={orders} rate={rate} hide={['shop']} />
      </Card>
    </div>
  );
}
