const Controller = require('../../core/Controller');
const Order = require('./order.model');
const Conversation = require('../chat/conversation.model');

// Allowed status changes: who can move an order from which state to which.
// The provider delivers food and craft orders herself, so those go through 'out_for_delivery';
// a service has no delivery and goes straight from in_progress to completed.
function nextSteps(order, role) {
  if (role === 'customer') return order.status === 'pending' ? ['cancelled'] : [];
  return {
    pending: ['accepted', 'cancelled'],
    accepted: ['in_progress', 'cancelled'],
    in_progress: [order.needs_delivery ? 'out_for_delivery' : 'completed'],
    out_for_delivery: ['completed'],
  }[order.status] ?? [];
}
const OPEN = ['pending', 'accepted', 'in_progress', 'out_for_delivery'];

class OrderController extends Controller {
  // Body: { items: [{ item_type, item_id, quantity, slot_id }], delivery_address_id, special_instruction, payment_method }
  async create(req, res) {
    res.status(201).json(await this.model.placeOrder(req.user, req.body));
  }

  // My orders (as customer or provider): GET /api/orders?status=pending
  async list(req, res) {
    res.json(await this.model.findForUser(req.user, req.query.status));
  }

  // One order with its lines, history, payment, review, chat id and the steps the user can take next.
  async get(req, res) {
    const order = await this.model.findOneForUser(req.user, req.params.id);
    if (!order) return this.notFound(res);
    res.json({ ...order, next: nextSteps(order, req.user.user_type) });
  }

  // Body: { status, note, estimated_delivery }. note is saved with the step (e.g. why it was cancelled).
  async setStatus(req, res) {
    const order = await this.model.findOneForUser(req.user, req.params.id);
    if (!order) return this.notFound(res);
    if (!nextSteps(order, req.user.user_type).includes(req.body.status)) {
      return res.status(400).json({ message: `Cannot change status from ${order.status} to ${req.body.status}` });
    }
    const { note, estimated_delivery } = req.body;
    res.json(await this.model.setStatus(order.order_id, req.body.status, {
      userId: req.user.user_id, note, estimated_delivery: req.user.user_type === 'provider' ? estimated_delivery : undefined,
    }));
  }

  // Provider changes the expected delivery time of an open order. Body: { estimated_delivery } (null clears it)
  async setEstimate(req, res) {
    const order = await this.model.findOneForUser(req.user, req.params.id);
    if (!order || order.provider_id !== req.user.provider_id) return this.notFound(res);
    if (!OPEN.includes(order.status)) return res.status(400).json({ message: 'This order is already finished' });
    if (req.body.estimated_delivery === undefined) return res.status(400).json({ message: 'estimated_delivery is required' });
    res.json(await this.model.setEstimate(order.order_id, req.body.estimated_delivery));
  }

  // Opens (or reopens) the chat between this order's customer and provider, for either of them.
  async chat(req, res) {
    const order = await this.model.findOneForUser(req.user, req.params.id);
    if (!order) return this.notFound(res);
    res.status(201).json(await Conversation.open(order.customer_id, order.provider_id));
  }
}

module.exports = new OrderController(Order, 'Order');
