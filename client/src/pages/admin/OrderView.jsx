import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import Empty from '../../components/Empty.jsx';
import { RowSkeletons } from '../../components/Skeleton.jsx';
import { formatAddress } from '../../components/AddressPicker.jsx';
import { dayTime, duration, isLate, OPEN, statusLabel, stepsOf, toDate } from '../../orderSteps.js';
import { Card, KIND, LateTag, OrderPill, PayLabel, commissionOf, egp, when } from './shared.jsx';

const ROLE = { customer: 'customer', provider: 'provider', admin: 'admin' };

// One order from the admin's side: every step with who and when, how long each took, and the delivery time against the promise.
export default function OrderView({ data, setError }) {
  const { id } = useParams();
  const [o, setO] = useState(undefined);
  useEffect(() => {
    setO(undefined);
    api(`/admin/orders/${id}`).then(setO).catch((e) => { setO(null); setError(e.message); });
  }, [id]);

  if (o === undefined) return <RowSkeletons count={3} />;
  if (o === null) return <Empty title="Order not found">It may have been deleted with its provider. <Link to="/admin/orders">Back to orders</Link></Empty>;

  const rate = data.commission_rate;
  const steps = stepsOf(o);
  const reached = new Map(o.history.map((h) => [h.status, h])); // first time it reached each step
  o.history.forEach((h) => { if (!reached.has(h.status)) reached.set(h.status, h); });
  const doneAt = reached.get('completed')?.changed_at;
  const diff = doneAt && o.estimated_delivery ? toDate(doneAt) - toDate(o.estimated_delivery) : null;
  const totalTime = doneAt ? toDate(doneAt) - toDate(o.order_date) : null;

  return (
    <div className="stack-y">
      <Link className="back" to="/admin/orders">← Orders</Link>

      <section className="panel profile order-profile">
        <div className="profile-main">
          <div className="profile-title"><h1>Order #{o.order_id}</h1><OrderPill status={o.status} order={o} /><LateTag order={o} /></div>
          <dl className="facts">
            <div><dt>Provider</dt><dd><Link className="strong-link" to={`/admin/providers/${o.provider_id}`}>{o.store_name}</Link></dd></div>
            <div><dt>Customer</dt><dd><Link className="strong-link" to={`/admin/customers/${o.customer_id}`}>{o.customer_name}</Link></dd></div>
            <div><dt>Type</dt><dd>{o.needs_delivery ? 'Delivered by the provider' : 'Home service'}</dd></div>
            <div><dt>Placed</dt><dd className="mono">{when(o.order_date)}</dd></div>
            <div><dt>{o.needs_delivery ? 'Promised by' : 'Due'}</dt><dd className={`mono${isLate(o) ? ' late' : ''}`}>{o.estimated_delivery ? when(o.estimated_delivery) : '–'}</dd></div>
            <div><dt>{o.needs_delivery ? 'Delivered' : 'Done'}</dt><dd className="mono">{doneAt ? when(doneAt) : '–'}</dd></div>
          </dl>
        </div>
      </section>

      <div className="kpis">
        <div className="kpi"><span className="kpi-label">Total</span><strong className="kpi-value">{egp(o.total_amount)}</strong><small>{egp(o.delivery_fee)} delivery</small></div>
        <div className="kpi"><span className="kpi-label">Your commission</span><strong className="kpi-value">{o.status === 'completed' ? egp(commissionOf(o, rate)) : '–'}</strong><small>{o.status === 'completed' ? 'Earned' : 'Counts once completed'}</small></div>
        <div className="kpi"><span className="kpi-label">Order to door</span><strong className="kpi-value">{totalTime === null ? '–' : duration(totalTime)}</strong>
          <small>{OPEN.includes(o.status) ? `Open for ${duration(Date.now() - toDate(o.order_date))}` : o.status === 'cancelled' ? 'Cancelled' : 'From placing to the end'}</small></div>
        <div className={`kpi${diff > 0 || isLate(o) ? ' alert' : ''}`}><span className="kpi-label">Against the time given</span>
          <strong className="kpi-value">{diff === null ? (isLate(o) ? 'Late' : '–') : diff > 0 ? `${duration(diff)} late` : 'On time'}</strong>
          <small>{diff !== null && diff <= 0 ? `${duration(-diff)} early` : o.estimated_delivery ? `Promised ${dayTime(o.estimated_delivery)}` : 'No time given'}</small></div>
      </div>

      <div className="dash">
        <Card title="Delivery process" sub="Every step, who made it and how long it took">
          <ol className="activity proc">
            {steps.map((s, i) => {
              const h = reached.get(s);
              const prev = i > 0 ? reached.get(steps[i - 1]) : null;
              return (
                <li key={s} className={h ? s : 'todo'}>
                  <span className="activity-dot" />
                  <div>
                    <strong>{statusLabel(s, o.needs_delivery)}</strong>
                    {h ? <small className="muted">{when(h.changed_at)}{h.changed_by_name && ` · ${h.changed_by_name} (${ROLE[h.changed_by_role] ?? 'user'})`}
                      {prev && <b className="step-took"> +{duration(toDate(h.changed_at) - toDate(prev.changed_at))}</b>}</small>
                      : <small className="muted">{o.status === 'cancelled' ? 'Not reached' : 'Not yet'}</small>}
                  </div>
                </li>
              );
            })}
            {reached.get('cancelled') && (
              <li className="cancelled">
                <span className="activity-dot" />
                <div>
                  <strong>Cancelled</strong>
                  <small className="muted">{when(reached.get('cancelled').changed_at)}{reached.get('cancelled').changed_by_name && ` · ${reached.get('cancelled').changed_by_name} (${ROLE[reached.get('cancelled').changed_by_role] ?? 'user'})`}</small>
                  {reached.get('cancelled').note && <p>{reached.get('cancelled').note}</p>}
                </div>
              </li>
            )}
          </ol>
        </Card>

        <Card title="Delivery" sub={o.needs_delivery ? 'The provider delivers it herself' : 'The provider comes to the customer'}>
          <dl className="money-list">
            <div><dt>Address</dt><dd>{o.street_address ? formatAddress(o) : '–'}</dd></div>
            <div><dt>Customer phone</dt><dd className="mono">{o.customer_phone ?? '–'}</dd></div>
            <div><dt>Provider phone</dt><dd className="mono">{o.provider_phone ?? '–'}</dd></div>
            <div><dt>Payment</dt><dd><PayLabel status={o.payment?.payment_status} />{o.payment && <small className="muted block">{o.payment.payment_method === 'card' ? 'Card' : 'Cash'} at the door · {egp(o.payment.amount)}</small>}</dd></div>
          </dl>
          {o.special_instruction && <p className="note"><strong>Customer note:</strong> {o.special_instruction}</p>}
        </Card>

        <Card className="wide flush" title="Items">
          <div className="table-wrap">
            <table className="dtable">
              <thead><tr><th>Item</th><th>Type</th><th className="num">Unit price</th><th className="num">Qty</th><th>Booked time</th><th className="num">Total</th></tr></thead>
              <tbody>
                {o.items.map((it) => (
                  <tr key={it.order_item_id}>
                    <td><strong>{it.title ?? 'Item no longer listed'}</strong></td>
                    <td>{KIND[it.item_type]}</td>
                    <td className="num mono">{egp(it.unit_price)}</td>
                    <td className="num mono">{it.quantity}</td>
                    <td className="mono nowrap">{it.slot_date ? `${it.slot_date} ${it.start_time.slice(0, 5)}–${it.end_time.slice(0, 5)}` : '–'}</td>
                    <td className="num mono">{egp(it.sub_total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={5}>Subtotal {egp(o.sub_total_amount)} + delivery {egp(o.delivery_fee)}</td><td className="num mono strong">{egp(o.total_amount)}</td></tr></tfoot>
            </table>
          </div>
        </Card>

        {o.payments.length > 1 && (
          <Card className="wide" title="Payment attempts">
            <ul className="queue">
              {o.payments.map((p) => (
                <li key={p.transaction_id}><span className="mono">#{p.transaction_id}</span>
                  <div><PayLabel status={p.payment_status} /><small className="muted">{p.payment_method} · {when(p.created_at)}</small></div>
                  <span className="mono">{egp(p.amount)}</span></li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="wide" title="Customer rating">
          {o.review ? (
            <>
              <p className="stars" aria-label={`${o.review.rating} out of 5`}>{'★'.repeat(o.review.rating)}<span>{'★'.repeat(5 - o.review.rating)}</span></p>
              {o.review.comment ? <p>{o.review.comment}</p> : <p className="muted">No comment.</p>}
            </>
          ) : <p className="muted">{o.status === 'completed' ? 'The customer has not rated this order yet.' : 'Customers can rate an order once it is completed.'}</p>}
        </Card>
      </div>
    </div>
  );
}
