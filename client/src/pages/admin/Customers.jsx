import { useState } from 'react';
import { Link } from 'react-router-dom';
import Empty from '../../components/Empty.jsx';
import { Card, Kpi, Who, date, egp, inRange, money, num } from './shared.jsx';

export default function Customers({ data, range }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('spent');
  const rate = data.commission_rate;
  const orders = inRange(data.orders, range);
  const rows = data.customers
    .filter((c) => !q || `${c.full_name} ${c.email} ${c.phone_number ?? ''} ${c.city ?? ''}`.toLowerCase().includes(q.toLowerCase().trim()))
    .map((c) => {
      const mine = orders.filter((o) => o.customer_id === c.customer_id);
      return { ...c, m: money(mine, rate), last: mine[0]?.order_date };
    })
    .sort((a, b) => (sort === 'spent' ? b.m.gross - a.m.gross : sort === 'orders' ? b.m.orders - a.m.orders : b.joined.localeCompare(a.joined)));
  const buyers = new Set(orders.map((o) => o.customer_id)).size;
  const all = money(orders, rate);

  return (
    <div className="stack-y">
      <div className="kpis">
        <Kpi label="Customers" value={num(data.customers.length)} note="Registered accounts" />
        <Kpi label="Ordered" value={num(buyers)} note="Placed at least one order in this period" />
        <Kpi label="Spent" value={egp(all.gross)} note="Completed orders" />
        <Kpi label="Average per buyer" value={egp(buyers ? all.gross / buyers : 0)} note="Completed sales ÷ buyers" />
      </div>
      <div className="filters">
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="spent">Most spent</option>
          <option value="orders">Most orders</option>
          <option value="joined">Newest</option>
        </select>
        <input className="search" type="search" aria-label="Search customers" placeholder="Name, email, phone or city" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length ? (
        <Card className="flush" title={`${rows.length} ${rows.length === 1 ? 'customer' : 'customers'}`}>
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr><th>Customer</th><th>Phone</th><th>City</th><th className="num">Orders</th><th className="num">Spent</th><th>Last order</th><th>Joined</th><th /></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.customer_id}>
                    <td><Who name={c.full_name} sub={c.email} to={`/admin/customers/${c.customer_id}`} /></td>
                    <td className="mono nowrap">{c.phone_number ?? '–'}</td>
                    <td>{c.city ?? <span className="muted">–</span>}</td>
                    <td className="num mono">{num(c.m.orders)}</td>
                    <td className="num mono">{egp(c.m.gross)}</td>
                    <td className="mono nowrap">{c.last ? date(c.last) : <span className="muted">Never</span>}</td>
                    <td className="mono nowrap">{date(c.joined)}</td>
                    <td><Link className="btn ghost sm" to={`/admin/customers/${c.customer_id}`}>Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : <Empty title="No customers match">Try another search.</Empty>}
    </div>
  );
}
