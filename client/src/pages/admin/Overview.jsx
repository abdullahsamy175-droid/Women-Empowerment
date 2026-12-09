import { Link } from 'react-router-dom';
import { Card, HBars, Kpi, OrdersTable, SalesChart, StatusBreakdown, egp, inRange, money, num, pct } from './shared.jsx';

export default function Overview({ data, range }) {
  const rate = data.commission_rate;
  const orders = inRange(data.orders, range);
  const m = money(orders, rate);
  const count = (s) => data.providers.filter((p) => p.verification_status === s).length;
  const waiting = data.providers.filter((p) => p.verification_status === 'pending');
  const top = data.providers
    .map((p) => ({ key: p.provider_id, label: p.store_name, to: `/admin/providers/${p.provider_id}`, value: money(orders.filter((o) => o.provider_id === p.provider_id), rate).gross }))
    .filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);

  return (
    <div className="dash">
      <div className="kpis">
        <Kpi label="Total sales" value={egp(m.gross)} note={`${m.completed} completed ${m.completed === 1 ? 'order' : 'orders'}`} />
        <Kpi label="Your profit" tone="commission" value={egp(m.commission)} note={`${pct(rate)} commission on completed orders`} to="/admin/finance" />
        <Kpi label="Provider earnings" tone="provider" value={egp(m.providerEarnings)} note="Sales minus your commission" to="/admin/finance" />
        <Kpi label="Open orders" value={egp(m.openValue)} note={`${m.openCount} not delivered yet · see deliveries`} to="/admin/deliveries" />
      </div>
      <div className="kpis small">
        <Kpi label="Orders" value={num(m.orders)} note={`Average ${egp(m.average)} · ${m.cancelled} cancelled`} />
        <Kpi label="Customers" value={num(data.customers.length)} note={`${new Set(orders.map((o) => o.customer_id)).size} ordered in this period`} to="/admin/customers" />
        <Kpi label="Providers" value={num(data.providers.length)} note={`${count('accepted')} active · ${count('suspended')} suspended`} to="/admin/providers" />
        <Kpi label="Waiting for approval" value={num(waiting.length)} note={waiting.length ? 'Review their documents' : 'All caught up'} tone={waiting.length ? 'warn' : undefined} to="/admin/providers?status=pending" />
      </div>

      <Card className="wide" title="Sales by day" sub="Completed orders, split into what providers earn and what you keep">
        <SalesChart orders={orders} rate={rate} />
      </Card>

      <Card title="Orders by status" sub={`${m.orders} orders`}>
        <StatusBreakdown orders={orders} />
      </Card>

      <Card title="Top providers" sub="By completed sales" action={<Link className="card-link" to="/admin/providers">All providers</Link>}>
        <HBars rows={top} />
      </Card>

      {waiting.length > 0 && (
        <Card className="wide" title="Waiting for approval" sub="New providers can't sell until you accept them">
          <ul className="queue">
            {waiting.map((p) => (
              <li key={p.provider_id}>
                <span className="avatar">{p.store_name[0]}</span>
                <div><strong>{p.store_name}</strong><small className="muted">{p.full_name} · {p.documents} {p.documents === 1 ? 'document' : 'documents'}</small></div>
                <Link className="btn sm" to={`/admin/providers/${p.provider_id}`}>Review</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="wide flush" title="Latest orders" action={<Link className="card-link" to="/admin/orders">All orders</Link>}>
        <OrdersTable orders={orders.slice(0, 6)} rate={rate} />
      </Card>
    </div>
  );
}
