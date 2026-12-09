// The steps of an order, as people see them. Mirrors nextSteps() in the backend's order.controller.js.
// Food and craft orders are delivered by the provider herself; a service has no delivery step.

export const stepsOf = (order) => (order.needs_delivery
  ? ['pending', 'accepted', 'in_progress', 'out_for_delivery', 'completed']
  : ['pending', 'accepted', 'in_progress', 'completed']);

export function statusLabel(status, needsDelivery = true) {
  return {
    pending: 'Placed',
    accepted: 'Accepted',
    in_progress: needsDelivery ? 'Preparing' : 'In progress',
    out_for_delivery: 'Out for delivery',
    completed: needsDelivery ? 'Delivered' : 'Done',
    cancelled: 'Cancelled',
  }[status] ?? status;
}

// Steps the user can move the order to next (the backend checks again).
export function nextSteps(order, role) {
  if (role === 'customer') return order.status === 'pending' ? ['cancelled'] : [];
  if (role !== 'provider') return [];
  return {
    pending: ['accepted', 'cancelled'],
    accepted: ['in_progress', 'cancelled'],
    in_progress: [order.needs_delivery ? 'out_for_delivery' : 'completed'],
    out_for_delivery: ['completed'],
  }[order.status] ?? [];
}

// Button text for the provider's next step.
export function actionLabel(status, needsDelivery) {
  return {
    accepted: 'Accept order',
    in_progress: needsDelivery ? 'Start preparing' : 'Start the service',
    out_for_delivery: 'Out for delivery',
    completed: needsDelivery ? 'Mark delivered' : 'Mark done',
    cancelled: 'Cancel order',
  }[status];
}

export const OPEN = ['pending', 'accepted', 'in_progress', 'out_for_delivery'];

// 'YYYY-MM-DD HH:MM:SS' (local time from the backend) → Date
export const toDate = (s) => (s ? new Date(s.replace(' ', 'T')) : null);
export const isLate = (order) => OPEN.includes(order.status) && order.estimated_delivery && toDate(order.estimated_delivery) < new Date();

export const clock = (s) => toDate(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
// "today 18:30", "tomorrow 09:00" or "Tue 9 Dec, 18:30"
export function dayTime(s) {
  const d = toDate(s);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  const day = days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === -1 ? 'yesterday'
    : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} ${clock(s)}`;
}
// Value for <input type="datetime-local">, e.g. '2026-12-08T18:30'
export function toInput(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
// "12 min", "1 h 5 min", "2 days"
export function duration(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(min, 0)} min`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  return `${Math.round(min / 1440)} days`;
}
