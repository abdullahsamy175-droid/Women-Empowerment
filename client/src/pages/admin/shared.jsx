import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { isLate, statusLabel } from '../../orderSteps.js';

// Formatting
export const egp = (n) => `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} EGP`;
export const num = (n) => Number(n || 0).toLocaleString('en-US');
export const pct = (n) => `${Math.round(n * 1000) / 10}%`;
export const shortDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const date = (d) => (d ? new Date(d.replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
export const when = (d) => new Date(d.replace(' ', 'T')).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const round2 = (n) => Math.round(n * 100) / 100;

export const ORDER_STATUS = [['pending', 'Waiting to accept'], ['accepted', 'Accepted'], ['in_progress', 'Preparing'], ['out_for_delivery', 'Out for delivery'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
export const ORDER_LABEL = Object.fromEntries(ORDER_STATUS);
export const OPEN = ['pending', 'accepted', 'in_progress', 'out_for_delivery'];
export const KIND = { food: 'Food', craft: 'Craft', service: 'Service' };

// Provider account states: [label, pill class]
export const PROVIDER_STATUS = {
  pending: ['Waiting', 'pending'],
  accepted: ['Active', 'completed'],
  suspended: ['Suspended', 'out'],
  rejected: ['Rejected', 'cancelled'],
};
export const ProviderPill = ({ status }) => <span className={`pill ${PROVIDER_STATUS[status]?.[1]}`}>{PROVIDER_STATUS[status]?.[0] ?? status}</span>;
// With the order, services read "In progress" / "Done" and food or crafts "Preparing" / "Delivered".
export const OrderPill = ({ status, order }) => (
  <span className={`pill plain ${status}`}>{order ? statusLabel(status, order.needs_delivery) : ORDER_LABEL[status]}</span>
);
export const LateTag = ({ order }) => (isLate(order) ? <span className="pill out">Late</span> : null);
export const PayLabel = ({ status }) => (status
  ? <span className={`pay ${status}`}>{status === 'success' ? 'Paid' : status === 'failed' ? 'Failed' : 'Unpaid'}</span>
  : <span className="muted">No payment</span>);

// Money for a set of orders. Only completed orders count as sales.
// The platform keeps `rate` of each subtotal; the provider gets the rest plus the delivery fee.
export function money(orders, rate) {
  const done = orders.filter((o) => o.status === 'completed');
  const sum = (list, f) => round2(list.reduce((t, o) => t + Number(o[f]), 0));
  const gross = sum(done, 'total_amount');
  const commission = round2(sum(done, 'sub_total_amount') * rate);
  const open = orders.filter((o) => OPEN.includes(o.status));
  const cancelled = orders.filter((o) => o.status === 'cancelled');
  const live = orders.length - cancelled.length;
  return {
    orders: orders.length,
    completed: done.length,
    gross,
    commission,
    delivery: sum(done, 'delivery_fee'),
    providerEarnings: round2(gross - commission),
    openCount: open.length,
    openValue: sum(open, 'total_amount'),
    cancelled: cancelled.length,
    cancelledValue: sum(cancelled, 'total_amount'),
    average: live ? round2(sum(orders.filter((o) => o.status !== 'cancelled'), 'total_amount') / live) : 0,
    collected: sum(orders.filter((o) => o.payment_status === 'success'), 'total_amount'),
    unpaid: sum(orders.filter((o) => o.payment_status === 'pending' && o.status !== 'cancelled'), 'total_amount'),
    failed: sum(orders.filter((o) => o.payment_status === 'failed'), 'total_amount'),
  };
}
export const commissionOf = (o, rate) => (o.status === 'completed' ? round2(o.sub_total_amount * rate) : 0);

// Date ranges for the range picker; `from` is a YYYY-MM-DD string or null for all time.
export const RANGES = [['all', 'All time'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['year', 'This year']];
export function rangeStart(range) {
  if (range === 'all') return null;
  const d = new Date();
  if (range === 'year') return `${d.getFullYear()}-01-01`;
  d.setDate(d.getDate() - Number(range) + 1);
  return d.toISOString().slice(0, 10);
}
export const inRange = (orders, range) => {
  const from = rangeStart(range);
  return from ? orders.filter((o) => o.order_date.slice(0, 10) >= from) : orders;
};

// Pieces
export function Kpi({ label, value, note, tone, to }) {
  const body = (
    <>
      <span className="kpi-label">{tone && <span className={`kpi-dot ${tone}`} />}{label}</span>
      <strong className="kpi-value">{value}</strong>
      {note && <small>{note}</small>}
    </>
  );
  return to ? <Link className={`kpi link${tone === 'warn' ? ' alert' : ''}`} to={to}>{body}</Link> : <div className="kpi">{body}</div>;
}

export const Card = ({ title, sub, action, className = '', children }) => (
  <section className={`panel card ${className}`}>
    {(title || action) && (
      <div className="card-head">
        <div><h2>{title}</h2>{sub && <small className="muted">{sub}</small>}</div>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Who = ({ name, sub, to, img }) => (
  <div className="cell-who">
    {img !== undefined ? (img ? <img className="thumb sm" src={img} alt="" /> : <span className="thumb sm thumb-ph">{name?.[0]}</span>) : <span className="avatar">{name?.[0]}</span>}
    <div>{to ? <Link to={to} className="strong-link">{name}</Link> : <strong>{name}</strong>}{sub && <small className="muted">{sub}</small>}</div>
  </div>
);

export function OrdersTable({ orders, rate, hide = [] }) {
  if (!orders.length) return <p className="muted pad">No orders.</p>;
  return (
    <div className="table-wrap">
      <table className="dtable">
        <thead><tr>
          <th>Order</th><th>Date</th>
          {!hide.includes('shop') && <th>Provider</th>}
          {!hide.includes('customer') && <th>Customer</th>}
          <th>Status</th><th>Payment</th><th className="num">Total</th><th className="num">Commission</th>
        </tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.order_id}>
              <td className="mono"><Link className="strong-link" to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link><small className="muted block">{o.item_count} {o.item_count === 1 ? 'item' : 'items'} · {o.kinds?.split(',').map((k) => KIND[k]).join(', ')}</small></td>
              <td className="mono nowrap">{when(o.order_date)}</td>
              {!hide.includes('shop') && <td><Link className="strong-link" to={`/admin/providers/${o.provider_id}`}>{o.store_name}</Link></td>}
              {!hide.includes('customer') && <td><Link className="strong-link" to={`/admin/customers/${o.customer_id}`}>{o.customer_name}</Link></td>}
              <td><span className="pill-row"><OrderPill status={o.status} order={o} /><LateTag order={o} /></span></td>
              <td><PayLabel status={o.payment_status} />{o.payment_method && <small className="muted block">{o.payment_method}</small>}</td>
              <td className="num mono">{egp(o.total_amount)}</td>
              <td className="num mono">{o.status === 'completed' ? egp(commissionOf(o, rate)) : <span className="muted">–</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Bars per day (empty days included), each split into the provider's share and the platform commission.
const SERIES = [['providerEarnings', 'Provider earnings', 's-provider'], ['commission', 'Your commission', 's-commission']];
export function SalesChart({ orders, rate }) {
  const [hover, setHover] = useState(null);
  const days = useMemo(() => {
    const done = orders.filter((o) => o.status === 'completed');
    if (!done.length) return [];
    const by = {};
    for (const o of done) (by[o.order_date.slice(0, 10)] ??= []).push(o);
    const keys = Object.keys(by).sort();
    const out = [];
    for (let d = new Date(`${keys[0]}T00:00:00Z`), end = new Date(`${keys.at(-1)}T00:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      out.push({ day: key, ...money(by[key] ?? [], rate) });
    }
    return out.slice(-90);
  }, [orders, rate]);
  if (!days.length) return <p className="muted pad">No completed orders in this period.</p>;

  const W = 760, H = 240, L = 52, B = 26, T = 12;
  const max = niceMax(Math.max(...days.map((d) => d.gross)));
  const step = (W - L) / days.length;
  const bw = Math.max(4, Math.min(30, step - 4));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const labelEvery = Math.ceil(days.length / 8);
  const h = hover !== null && days[hover];

  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <ul className="legend inline">
        {SERIES.map(([, label, cls]) => <li key={cls}><span className={`dot ${cls}`} />{label}</li>)}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Completed sales per day, split into provider earnings and your commission">
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} className="grid-line" />
            <text x={L - 8} y={y(v) + 4} className="axis" textAnchor="end">{num(v)}</text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = L + i * step + (step - bw) / 2;
          const pTop = y(d.providerEarnings);
          return (
            <g key={d.day} className={hover === i ? 'on' : ''}>
              {d.providerEarnings > 0 && <rect x={x} y={pTop} width={bw} height={y(0) - pTop} className="s-provider" />}
              {d.commission > 0 && <path d={bar(x, y(d.gross), bw, pTop - y(d.gross) - 2)} className="s-commission" />}
              {i % labelEvery === 0 && <text x={x + bw / 2} y={H - 8} className="axis" textAnchor="middle">{shortDay(d.day)}</text>}
              <rect x={L + i * step} y={T} width={step} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${((L + hover * step + step / 2) / W) * 100}%` }}>
          <strong>{shortDay(h.day)}</strong>
          <span>{h.completed} completed {h.completed === 1 ? 'order' : 'orders'}</span>
          <span>Sales <b>{egp(h.gross)}</b></span>
          <span><i className="dot s-provider" />Provider <b>{egp(h.providerEarnings)}</b></span>
          <span><i className="dot s-commission" />Commission <b>{egp(h.commission)}</b></span>
        </div>
      )}
      <table className="sr-only">
        <caption>Completed sales per day</caption>
        <thead><tr><th>Day</th><th>Sales</th><th>Provider earnings</th><th>Commission</th></tr></thead>
        <tbody>{days.filter((d) => d.completed).map((d) => <tr key={d.day}><td>{d.day}</td><td>{d.gross}</td><td>{d.providerEarnings}</td><td>{d.commission}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

// One bar split by order status, with labels and counts beside it.
export function StatusBreakdown({ orders }) {
  if (!orders.length) return <p className="muted pad">No orders in this period.</p>;
  const by = Object.fromEntries(ORDER_STATUS.map(([k]) => [k, orders.filter((o) => o.status === k)]));
  return (
    <>
      <div className="stack" role="img" aria-label={ORDER_STATUS.map(([k, l]) => `${l} ${by[k].length}`).join(', ')}>
        {ORDER_STATUS.filter(([k]) => by[k].length).map(([k, l]) => <span key={k} className={`seg ${k}`} style={{ flexGrow: by[k].length }} title={`${l}: ${by[k].length}`} />)}
      </div>
      <ul className="legend">
        {ORDER_STATUS.map(([k, l]) => (
          <li key={k}><span className={`dot ${k}`} />{l}<b className="mono">{by[k].length}</b>
            <small className="muted mono">{egp(by[k].reduce((t, o) => t + o.total_amount, 0))}</small></li>
        ))}
      </ul>
    </>
  );
}

export function HBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="muted pad">Nothing yet.</p>;
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.key}>
          <Link className="hbar-name" to={r.to}>{r.label}</Link>
          <span className="hbar-track"><span className="hbar" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="mono hbar-val">{egp(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

// Round the top of an axis up to 1, 2 or 5 × a power of ten.
function niceMax(v) {
  if (v <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).find((m) => m >= v);
}

// A bar with 4px rounded top corners and a square base.
function bar(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export const itemStock = (i) => (i.kind === 'service' ? 'service' : !i.is_available ? 'hidden' : i.stock_quantity === 0 ? 'out'
  : i.stock_quantity !== null && i.stock_quantity <= 3 ? 'low' : 'ok');
export const StockCell = ({ item }) => ({
  service: <span className="muted">Booked by time</span>,
  hidden: <span className="pill cancelled">Hidden</span>,
  out: <span className="pill out">Out of stock</span>,
  low: <span className="pill pending">Only {item.stock_quantity} left</span>,
  ok: <span className="mono">{item.stock_quantity ?? 'Made to order'}</span>,
}[itemStock(item)]);
