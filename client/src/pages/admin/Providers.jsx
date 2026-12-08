import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Empty from '../../components/Empty.jsx';
import { Card, PROVIDER_STATUS, ProviderPill, Who, egp, inRange, money, num } from './shared.jsx';

const FILTERS = [['', 'All'], ['pending', 'Waiting'], ['accepted', 'Active'], ['suspended', 'Suspended'], ['rejected', 'Rejected']];

export default function Providers({ data, range }) {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const [q, setQ] = useState('');
  const rate = data.commission_rate;
  const orders = inRange(data.orders, range);
  const itemCount = (id) => data.items.filter((i) => i.provider_id === id).length;
  const rows = data.providers
    .filter((p) => (!status || p.verification_status === status)
      && (!q || `${p.store_name} ${p.full_name} ${p.email}`.toLowerCase().includes(q.toLowerCase().trim())))
    .map((p) => ({ ...p, m: money(orders.filter((o) => o.provider_id === p.provider_id), rate) }));

  return (
    <div className="stack-y">
      <div className="filters">
        <div className="segmented" role="tablist" aria-label="Provider status">
          {FILTERS.map(([k, l]) => {
            const n = k ? data.providers.filter((p) => p.verification_status === k).length : data.providers.length;
            return (
              <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''}
                onClick={() => setParams(k ? { status: k } : {}, { replace: true })}>
                {l} <span className="count">{n}</span>
              </button>
            );
          })}
        </div>
        <input className="search" type="search" aria-label="Search providers" placeholder="Shop, name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length ? (
        <Card className="flush" title={`${rows.length} ${rows.length === 1 ? 'provider' : 'providers'}`} sub="Sales and earnings count completed orders in the chosen date range">
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr>
                <th>Provider</th><th>Status</th><th className="num">Items</th><th className="num">Orders</th>
                <th className="num">Sales</th><th className="num">Provider earns</th><th className="num">Your commission</th><th className="num">Rating</th><th />
              </tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.provider_id}>
                    <td><Who name={p.store_name} sub={`${p.full_name} · ${p.email}`} to={`/admin/providers/${p.provider_id}`} /></td>
                    <td><ProviderPill status={p.verification_status} /></td>
                    <td className="num mono">{itemCount(p.provider_id)}</td>
                    <td className="num mono">{num(p.m.orders)}</td>
                    <td className="num mono">{egp(p.m.gross)}</td>
                    <td className="num mono">{egp(p.m.providerEarnings)}</td>
                    <td className="num mono">{egp(p.m.commission)}</td>
                    <td className="num mono">{p.rating ? p.rating.toFixed(1) : '–'}</td>
                    <td><Link className="btn ghost sm" to={`/admin/providers/${p.provider_id}`}>{p.verification_status === 'pending' ? 'Review' : 'Open'}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : <Empty title={status ? `No ${PROVIDER_STATUS[status][0].toLowerCase()} providers` : 'No providers match'}>Try another filter or search.</Empty>}
    </div>
  );
}
