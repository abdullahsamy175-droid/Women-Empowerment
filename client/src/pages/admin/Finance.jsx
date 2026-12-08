import { Card, Kpi, SalesChart, Who, egp, inRange, money, num, pct } from './shared.jsx';

export default function Finance({ data, range }) {
  const rate = data.commission_rate;
  const orders = inRange(data.orders, range);
  const m = money(orders, rate);
  const share = m.gross ? m.commission / m.gross : 0;
  const rows = data.providers
    .map((p) => ({ ...p, m: money(orders.filter((o) => o.provider_id === p.provider_id), rate) }))
    .filter((p) => p.m.orders)
    .sort((a, b) => b.m.gross - a.m.gross);

  return (
    <div className="dash">
      <div className="kpis">
        <Kpi label="Total sales" value={egp(m.gross)} note={`${m.completed} completed orders, delivery included`} />
        <Kpi label="Your profit" tone="commission" value={egp(m.commission)} note={`${pct(rate)} of each completed subtotal`} />
        <Kpi label="Provider earnings" tone="provider" value={egp(m.providerEarnings)} note={`Includes ${egp(m.delivery)} delivery fees`} />
        <Kpi label="Still to come" value={egp(m.openValue)} note={`${m.openCount} open orders · about ${egp(m.openValue * rate)} commission`} />
      </div>

      <Card className="wide" title="Where the money goes" sub="Completed sales in this period">
        {m.gross ? (
          <>
            <div className="stack tall" role="img" aria-label={`Provider earnings ${egp(m.providerEarnings)}, your commission ${egp(m.commission)}`}>
              <span className="seg s-provider" style={{ flexGrow: m.providerEarnings }} />
              <span className="seg s-commission" style={{ flexGrow: m.commission }} />
            </div>
            <ul className="legend split">
              <li><span className="dot s-provider" />Provider earnings<b className="mono">{egp(m.providerEarnings)}</b><small className="muted mono">{pct(1 - share)}</small></li>
              <li><span className="dot s-commission" />Your commission (profit)<b className="mono">{egp(m.commission)}</b><small className="muted mono">{pct(share)}</small></li>
            </ul>
          </>
        ) : <p className="muted">No completed orders in this period.</p>}
      </Card>

      <Card title="Payments" sub="Latest payment of each order">
        <dl className="money-list">
          <div><dt><span className="pay success">Paid</span></dt><dd className="mono">{egp(m.collected)}</dd></div>
          <div><dt><span className="pay pending">Unpaid</span></dt><dd className="mono">{egp(m.unpaid)}</dd></div>
          <div><dt><span className="pay failed">Failed</span></dt><dd className="mono">{egp(m.failed)}</dd></div>
        </dl>
      </Card>

      <Card title="Lost to cancellations" sub="Orders cancelled before completion">
        <dl className="money-list">
          <div><dt>Cancelled orders</dt><dd className="mono">{num(m.cancelled)}</dd></div>
          <div><dt>Order value</dt><dd className="mono">{egp(m.cancelledValue)}</dd></div>
          <div><dt>Commission missed</dt><dd className="mono">{egp(orders.filter((o) => o.status === 'cancelled').reduce((t, o) => t + o.sub_total_amount * rate, 0))}</dd></div>
        </dl>
      </Card>

      <Card className="wide" title="Sales by day" sub="Provider earnings and your commission">
        <SalesChart orders={orders} rate={rate} />
      </Card>

      <Card className="wide flush" title="By provider" sub="What each provider sold, earned and paid you">
        {rows.length ? (
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr>
                <th>Provider</th><th className="num">Completed</th><th className="num">Sales</th><th className="num">Delivery</th>
                <th className="num">Provider earns</th><th className="num">Your commission</th><th className="num">Open</th>
              </tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.provider_id}>
                    <td><Who name={p.store_name} sub={p.full_name} to={`/admin/providers/${p.provider_id}`} /></td>
                    <td className="num mono">{num(p.m.completed)}</td>
                    <td className="num mono">{egp(p.m.gross)}</td>
                    <td className="num mono">{egp(p.m.delivery)}</td>
                    <td className="num mono">{egp(p.m.providerEarnings)}</td>
                    <td className="num mono strong">{egp(p.m.commission)}</td>
                    <td className="num mono">{egp(p.m.openValue)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr>
                <td>Total</td><td className="num mono">{num(m.completed)}</td><td className="num mono">{egp(m.gross)}</td><td className="num mono">{egp(m.delivery)}</td>
                <td className="num mono">{egp(m.providerEarnings)}</td><td className="num mono strong">{egp(m.commission)}</td><td className="num mono">{egp(m.openValue)}</td>
              </tr></tfoot>
            </table>
          </div>
        ) : <p className="muted pad">No orders in this period.</p>}
      </Card>

      <p className="muted fine wide">
        Your commission is {pct(rate)} of each completed order's subtotal. Delivery fees go to the provider. Change the rate with
        <code> COMMISSION_RATE</code> in the backend's <code>.env</code> file; it applies to all orders, past ones included.
      </p>
    </div>
  );
}
