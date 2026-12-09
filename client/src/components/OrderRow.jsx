import { Link } from 'react-router-dom';
import { actionLabel, dayTime, isLate, nextSteps, OPEN, statusLabel } from '../orderSteps.js';

export const StatusPill = ({ order }) => (
  <span className={`pill plain ${order.status}`}>{statusLabel(order.status, order.needs_delivery)}</span>
);

// One order in the list. The provider can take the next forward step from here;
// cancelling (with a reason) and the delivery time are on the order page.
export default function OrderRow({ order: o, user, index, onStatus }) {
  const forward = nextSteps(o, user.user_type).filter((s) => s !== 'cancelled');
  const late = isLate(o);
  return (
    <div className="row" style={{ '--i': index }}>
      <span className="mono muted">#{o.order_id}</span>
      <Link className="row-main" to={`/orders/${o.order_id}`}>
        <strong>{user.user_type === 'provider' ? o.customer_name : o.store_name}</strong>
        <small className={late ? 'late' : 'muted'}>
          {OPEN.includes(o.status) && o.estimated_delivery
            ? `${late ? 'Late · was expected' : o.needs_delivery ? 'Expected' : 'Due'} ${dayTime(o.estimated_delivery)}`
            : new Date(o.order_date.replace(' ', 'T')).toLocaleDateString()}
          {' · View details'}
        </small>
      </Link>
      <span className="mono">{o.total_amount} EGP</span>
      <StatusPill order={o} />
      <div className="row-actions">
        {forward.map((s) => (
          <button key={s} className="btn sm" onClick={() => onStatus(o.order_id, s)}>{actionLabel(s, o.needs_delivery)}</button>
        ))}
      </div>
    </div>
  );
}
