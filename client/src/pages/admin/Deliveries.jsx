import { Link } from 'react-router-dom';
import { dayTime, duration, isLate, statusLabel, toDate } from '../../orderSteps.js';
import { Card, Kpi, LateTag, Who, inRange, num, pct, when } from './shared.jsx';

// The live board: every order not finished yet, in the step it is in now.
const COLUMNS = [
  ['pending', 'Waiting to accept', 'The shop has not answered yet'],
  ['accepted', 'Accepted', 'Not started yet'],
  ['in_progress', 'Preparing', 'Being made, or service under way'],
  ['out_for_delivery', 'Out for delivery', 'On the way to the customer'],
];
// The stages of a delivered order, from its history: [label, from, to]
const STAGES = [
  ['Waiting to be accepted', 'order_date', 'accepted_at'],
  ['Accepted, not started', 'accepted_at', 'preparing_at'],
  ['Preparing', 'preparing_at', 'out_at'],
  ['On the road', 'out_at', 'done_at'],
];

const ms = (a, b) => (a && b ? toDate(b) - toDate(a) : null);
const avg = (list) => (list.length ? list.reduce((t, v) => t + v, 0) / list.length : null);
const since = (o) => o.out_at ?? o.preparing_at ?? o.accepted_at ?? o.order_date; // when it reached its current step
const lateBy = (o) => (o.estimated_delivery && o.done_at ? toDate(o.done_at) - toDate(o.estimated_delivery) : null);

// Delivered food/craft orders in a list, measured.
function measure(orders) {
  const delivered = orders.filter((o) => o.needs_delivery && o.status === 'completed' && o.done_at);
  const timed = delivered.filter((o) => o.estimated_delivery);
  const onTime = timed.filter((o) => lateBy(o) <= 0).length;
  return {
    delivered: delivered.length,
    total: avg(delivered.map((o) => ms(o.order_date, o.done_at))),
    stages: STAGES.map(([label, a, b]) => [label, avg(delivered.map((o) => ms(o[a], o[b])).filter((v) => v !== null))]),
    timed: timed.length,
    onTime,
    onTimeShare: timed.length ? onTime / timed.length : null,
  };
}

export default function Deliveries({ data, range }) {
  const open = data.orders.filter((o) => COLUMNS.some(([k]) => k === o.status)); // live: not limited by the date range
  const late = open.filter(isLate);
  const orders = inRange(data.orders, range);
  const m = measure(orders);
  const cancelled = orders.filter((o) => o.status === 'cancelled').length;
  const maxStage = Math.max(1, ...m.stages.map(([, v]) => v ?? 0));
  const byProvider = data.providers
    .map((p) => {
      const mine = orders.filter((o) => o.provider_id === p.provider_id);
      return { ...p, m: measure(mine), open: open.filter((o) => o.provider_id === p.provider_id).length,
        late: late.filter((o) => o.provider_id === p.provider_id).length, cancelled: mine.filter((o) => o.status === 'cancelled').length };
    })
    .filter((p) => p.m.delivered || p.open || p.cancelled)
    .sort((a, b) => b.late - a.late || b.open - a.open || b.m.delivered - a.m.delivered);
  const recent = orders.filter((o) => o.needs_delivery && o.status === 'completed' && o.done_at)
    .sort((a, b) => toDate(b.done_at) - toDate(a.done_at)).slice(0, 8);

  return (
    <div className="dash">
      <div className="kpis">
        <Kpi label="In progress now" value={num(open.length)} note={`${open.filter((o) => o.status === 'pending').length} waiting for the shop to accept`} />
        <Kpi label="On the road now" value={num(open.filter((o) => o.status === 'out_for_delivery').length)} note="Providers delivering right now" />
        <Kpi label="Late now" value={num(late.length)} tone={late.length ? 'warn' : undefined}
          note={late.length ? 'Past the time the provider gave' : 'Everything on time'} />
        <Kpi label="Delivered" value={num(m.delivered)}
          note={m.onTimeShare === null ? `${cancelled} cancelled in this period` : `${pct(m.onTimeShare)} on time · ${cancelled} cancelled`} />
      </div>

      <Card className="wide" title="Live board" sub="Every order that is not finished yet, by step. Refreshes when you reopen the page.">
        <div className="board">
          {COLUMNS.map(([key, label, hint]) => {
            const list = open.filter((o) => o.status === key).sort((a, b) => toDate(since(a)) - toDate(since(b)));
            return (
              <section key={key} className={`board-col ${key}`} aria-label={label}>
                <header><span className={`dot ${key}`} /><strong>{label}</strong><span className="count">{list.length}</span></header>
                <small className="muted">{hint}</small>
                {list.length ? list.map((o) => (
                  <Link key={o.order_id} to={`/admin/orders/${o.order_id}`} className={`board-card${isLate(o) ? ' late-card' : ''}`}>
                    <span className="board-top"><b className="mono">#{o.order_id}</b><LateTag order={o} />{!o.needs_delivery && <span className="pill accepted">Service</span>}</span>
                    <strong>{o.store_name}</strong>
                    <small className="muted">to {o.customer_name}{o.city ? `, ${o.city}` : ''}</small>
                    <small className="board-meta">
                      <span>In this step {duration(Date.now() - toDate(since(o)))}</span>
                      <span className={isLate(o) ? 'late' : ''}>{o.estimated_delivery ? `${isLate(o) ? 'Was due' : 'Due'} ${dayTime(o.estimated_delivery)}` : 'No time given'}</span>
                    </small>
                  </Link>
                )) : <p className="board-empty">None</p>}
              </section>
            );
          })}
        </div>
      </Card>

      <Card title="Where the time goes" sub={m.delivered ? `Average of ${m.delivered} delivered ${m.delivered === 1 ? 'order' : 'orders'}, ${duration(m.total)} from order to door` : 'Delivered orders in this period'}>
        {m.delivered ? (
          <ul className="hbars stage-bars">
            {m.stages.map(([label, v]) => (
              <li key={label}>
                <span className="hbar-name">{label}</span>
                <span className="hbar-track"><span className="hbar" style={{ width: `${((v ?? 0) / maxStage) * 100}%` }} /></span>
                <span className="mono hbar-val">{v === null ? '–' : duration(v)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted pad">No delivered orders in this period.</p>}
      </Card>

      <Card title="On time" sub="Delivered before the time the provider gave">
        {m.timed ? (
          <>
            <div className="stack tall" role="img" aria-label={`${m.onTime} on time, ${m.timed - m.onTime} late`}>
              {m.onTime > 0 && <span className="seg completed" style={{ flexGrow: m.onTime }} />}
              {m.timed - m.onTime > 0 && <span className="seg late-seg" style={{ flexGrow: m.timed - m.onTime }} />}
            </div>
            <ul className="legend">
              <li><span className="dot completed" />On time<b className="mono">{m.onTime}</b><small className="muted mono">{pct(m.onTime / m.timed)}</small></li>
              <li><span className="dot late-seg" />Late<b className="mono">{m.timed - m.onTime}</b><small className="muted mono">{pct(1 - m.onTime / m.timed)}</small></li>
            </ul>
            {m.delivered > m.timed && <small className="muted">{m.delivered - m.timed} delivered without a time given are left out.</small>}
          </>
        ) : <p className="muted pad">No delivered orders with an expected time in this period.</p>}
      </Card>

      <Card className="wide flush" title="By provider" sub="Each provider delivers her own orders">
        {byProvider.length ? (
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr>
                <th>Provider</th><th className="num">Open now</th><th className="num">Late now</th><th className="num">Delivered</th>
                <th className="num">Order to door</th><th className="num">On time</th><th className="num">Cancelled</th>
              </tr></thead>
              <tbody>
                {byProvider.map((p) => (
                  <tr key={p.provider_id}>
                    <td><Who name={p.store_name} sub={p.full_name} to={`/admin/providers/${p.provider_id}`} /></td>
                    <td className="num mono">{num(p.open)}</td>
                    <td className={`num mono${p.late ? ' late' : ''}`}>{num(p.late)}</td>
                    <td className="num mono">{num(p.m.delivered)}</td>
                    <td className="num mono">{p.m.total === null ? '–' : duration(p.m.total)}</td>
                    <td className="num mono">{p.m.onTimeShare === null ? '–' : pct(p.m.onTimeShare)}</td>
                    <td className="num mono">{num(p.cancelled)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted pad">No orders in this period.</p>}
      </Card>

      <Card className="wide flush" title="Latest deliveries" sub="Delivered food and craft orders">
        {recent.length ? (
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr><th>Order</th><th>Provider → customer</th><th>Placed</th><th>Delivered</th><th className="num">Took</th><th>Against the time given</th></tr></thead>
              <tbody>
                {recent.map((o) => {
                  const diff = lateBy(o);
                  return (
                    <tr key={o.order_id}>
                      <td className="mono"><Link className="strong-link" to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                      <td><strong>{o.store_name}</strong><small className="muted block">to {o.customer_name}{o.city ? `, ${o.city}` : ''}</small></td>
                      <td className="mono nowrap">{when(o.order_date)}</td>
                      <td className="mono nowrap">{when(o.done_at)}</td>
                      <td className="num mono">{duration(ms(o.order_date, o.done_at))}</td>
                      <td>{diff === null ? <span className="muted">No time given</span>
                        : diff > 0 ? <span className="late">{duration(diff)} late</span>
                        : <span className="pay success">On time</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="muted pad">No deliveries in this period.</p>}
      </Card>

      <p className="muted fine wide">
        Providers deliver their own orders. Steps: {['pending', 'accepted', 'in_progress', 'out_for_delivery', 'completed'].map((s) => statusLabel(s)).join(' → ')}.
        Services skip "Out for delivery". Times come from each order's history; orders from before history was kept only have the time they were placed.
      </p>
    </div>
  );
}
