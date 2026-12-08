import { Link, useParams } from 'react-router-dom';
import Empty from '../../components/Empty.jsx';
import { Card, Kpi, OrdersTable, date, egp, money, num } from './shared.jsx';

export default function CustomerProfile({ data }) {
  const { id } = useParams();
  const c = data.customers.find((x) => x.customer_id === Number(id));
  if (!c) return <Empty title="Customer not found">This account may have been deleted. <Link to="/admin/customers">Back to customers</Link></Empty>;

  const orders = data.orders.filter((o) => o.customer_id === c.customer_id);
  const m = money(orders, data.commission_rate);
  const shops = new Set(orders.map((o) => o.provider_id)).size;

  return (
    <div className="stack-y">
      <Link className="back" to="/admin/customers">← Customers</Link>
      <section className="panel profile">
        <span className="avatar xl">{c.full_name[0]}</span>
        <div className="profile-main">
          <div className="profile-title"><h1>{c.full_name}</h1><span className="pill accepted">Customer</span></div>
          <dl className="facts">
            <div><dt>Email</dt><dd><a href={`mailto:${c.email}`}>{c.email}</a></dd></div>
            <div><dt>Phone</dt><dd className="mono">{c.phone_number ?? '–'}</dd></div>
            <div><dt>City</dt><dd>{c.city ?? '–'}</dd></div>
            <div><dt>Joined</dt><dd>{date(c.joined)}</dd></div>
            <div><dt>Loyalty points</dt><dd className="mono">{num(c.loyalty_points)}</dd></div>
          </dl>
        </div>
      </section>

      <div className="kpis">
        <Kpi label="Orders" value={num(m.orders)} note={`From ${shops} ${shops === 1 ? 'provider' : 'providers'}`} />
        <Kpi label="Spent" value={egp(m.gross)} note={`${m.completed} completed`} />
        <Kpi label="Average order" value={egp(m.average)} note="Cancelled orders left out" />
        <Kpi label="Open / cancelled" value={`${m.openCount} / ${m.cancelled}`} note={`${egp(m.openValue)} still open`} />
      </div>

      <Card className="flush" title="Orders" sub={`${num(orders.length)} in total`}>
        <OrdersTable orders={orders} rate={data.commission_rate} hide={['customer']} />
      </Card>
    </div>
  );
}
