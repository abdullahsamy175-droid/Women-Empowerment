import { useState } from 'react';
import Empty from '../../components/Empty.jsx';
import { Card, Kpi, ORDER_STATUS, OrdersTable, egp, inRange, money, num } from './shared.jsx';

export default function Orders({ data, range }) {
  const [status, setStatus] = useState('');
  const [provider, setProvider] = useState('');
  const [q, setQ] = useState('');
  const rate = data.commission_rate;
  const orders = inRange(data.orders, range);
  const m = money(orders, rate);
  const shown = orders.filter((o) => (!status || o.status === status) && (!provider || o.provider_id === Number(provider))
    && (!q || `#${o.order_id} ${o.store_name} ${o.customer_name}`.toLowerCase().includes(q.toLowerCase().trim())));

  return (
    <div className="stack-y">
      <div className="kpis">
        <Kpi label="Orders" value={num(m.orders)} note={`Average ${egp(m.average)}`} />
        <Kpi label="Completed" value={num(m.completed)} note={egp(m.gross)} />
        <Kpi label="Open" value={num(m.openCount)} note={egp(m.openValue)} />
        <Kpi label="Cancelled" value={num(m.cancelled)} note={egp(m.cancelledValue)} />
      </div>
      <div className="filters">
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {ORDER_STATUS.map(([k, l]) => <option key={k} value={k}>{l} ({orders.filter((o) => o.status === k).length})</option>)}
        </select>
        <select aria-label="Provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="">All providers</option>
          {data.providers.map((p) => <option key={p.provider_id} value={p.provider_id}>{p.store_name}</option>)}
        </select>
        <input className="search" type="search" aria-label="Search orders" placeholder="Order #, provider or customer" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {shown.length ? (
        <Card className="flush" title={`${shown.length} ${shown.length === 1 ? 'order' : 'orders'}`}>
          <OrdersTable orders={shown} rate={rate} />
        </Card>
      ) : <Empty title="No orders match">Try another status, provider or date range.</Empty>}
    </div>
  );
}
