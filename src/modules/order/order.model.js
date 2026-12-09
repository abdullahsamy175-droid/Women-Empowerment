const { query, one, transaction, httpError } = require('../../db/connection');
const Model = require('../../core/Model');
const OrderItem = require('./order-item.model');
const FoodItem = require('../item/food.model');
const CraftItem = require('../item/craft.model');
const DomesticService = require('../item/service.model');

const DELIVERY_FEE = 20; // ponytail: flat fee for orders with food/craft items; make it per provider or by distance if needed

// Which model handles each item_type. Each one knows its table, id column and how to price an item.
const ITEM_MODELS = { food: FoodItem, craft: CraftItem, service: DomesticService };

const money = (n) => Math.round(n * 100) / 100;

// Orders with names, phones and the delivery address. Food and craft orders are delivered by the
// provider herself; an order needs delivery exactly when it has a delivery fee (see placeOrder).
const SELECT = `SELECT o.*, o.delivery_fee > 0 AS needs_delivery,
    cu.full_name AS customer_name, cu.phone_number AS customer_phone, sp.store_name, pu.phone_number AS provider_phone,
    a.street_address, a.city, a.district, a.building_number, a.floor
  FROM orders o
  JOIN customers c ON c.customer_id = o.customer_id
  JOIN users cu ON cu.user_id = c.user_id
  JOIN service_providers sp ON sp.provider_id = o.provider_id
  JOIN users pu ON pu.user_id = sp.user_id
  LEFT JOIN user_addresses a ON a.address_id = o.delivery_address_id`;
// Only the orders the user is part of. Takes the user's customer_id, then provider_id.
const MINE = 'WHERE (o.customer_id = ? OR o.provider_id = ?)';

const PAYMENT_METHODS = ['cash', 'card'];
const withFlag = (o) => o && { ...o, needs_delivery: Boolean(o.needs_delivery) };

// 'YYYY-MM-DDTHH:MM' (a datetime-local input) or 'YYYY-MM-DD HH:MM[:SS]' → 'YYYY-MM-DD HH:MM:SS'; null clears it.
function toDateTime(v) {
  if (v === null || v === '') return null;
  const m = typeof v === 'string' && v.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/);
  if (!m || Number.isNaN(Date.parse(`${m[1]}T${m[2]}`))) throw httpError(400, 'estimated_delivery must look like 2026-12-08T18:30');
  return `${m[1]} ${m[2]}${m[3] ?? ':00'}`;
}

class OrderModel extends Model {
  constructor() {
    super('orders', 'order_id', [], [
      'customer_id', 'provider_id', 'delivery_address_id', 'special_instruction', 'sub_total_amount', 'delivery_fee', 'total_amount',
    ]);
  }

  // items: [{ item_type: 'food' | 'craft' | 'service', item_id, quantity, slot_id }]
  // payment_method: 'cash' (default) or 'card', both paid to the provider at the door.
  // Checks every item, takes stock / books slots, then saves the order, its lines, its payment and
  // its first history step: all or nothing.
  placeOrder(user, { items, delivery_address_id, special_instruction, payment_method = 'cash' }) {
    return transaction(async (db) => {
      if (!Array.isArray(items) || !items.length) throw httpError(400, 'items must be a non-empty array');
      if (!PAYMENT_METHODS.includes(payment_method)) throw httpError(400, 'payment_method must be cash or card');
      if (delivery_address_id &&
          !(await one('SELECT 1 FROM user_addresses WHERE address_id = ? AND user_id = ?', [delivery_address_id, user.user_id], db))) {
        throw httpError(400, 'delivery_address_id is not one of your addresses');
      }

      let providerId, subTotal = 0, needsDelivery = false;
      const lines = [];
      for (const { item_type, item_id, quantity = 1, slot_id } of items) {
        const itemModel = ITEM_MODELS[item_type];
        if (!itemModel) throw httpError(400, 'item_type must be food, craft or service');
        if (!Number.isInteger(quantity) || quantity < 1) throw httpError(400, 'quantity must be a whole number of at least 1');
        const { table, idColumn } = itemModel;

        // FOR UPDATE locks the item row until the order is saved, so two orders can't both take the last one.
        const item = await one(
          `SELECT t.*, sp.verification_status FROM ${table} t JOIN service_providers sp ON sp.provider_id = t.provider_id
           WHERE t.${idColumn} = ? FOR UPDATE`,
          [item_id], db
        );
        if (!item || item.verification_status !== 'accepted' || item.is_available === false) {
          throw httpError(404, `${item_type} ${item_id} is not available`);
        }
        providerId ??= item.provider_id;
        if (item.provider_id !== providerId) throw httpError(400, 'All items in one order must be from the same provider');

        if (item_type === 'service') {
          if (slot_id) {
            const { affectedRows } = await query(
              'UPDATE appointment_slots SET is_booked = TRUE WHERE slot_id = ? AND service_id = ? AND NOT is_booked',
              [slot_id, item.service_id], db
            );
            if (!affectedRows) throw httpError(400, `Slot ${slot_id} is not available for this service`);
          }
        } else {
          needsDelivery = true;
          if (item.stock_quantity !== null) {
            if (item.stock_quantity < quantity) throw httpError(400, `Only ${item.stock_quantity} left of "${item.title}"`);
            await query(`UPDATE ${table} SET stock_quantity = stock_quantity - ? WHERE ${idColumn} = ?`, [quantity, item[idColumn]], db);
          }
        }

        const unitPrice = money(itemModel.unitPrice(item)); // each item model prices its own items
        subTotal += unitPrice * quantity;
        lines.push({
          item_type,
          food_item_id: null, craft_item_id: null, service_id: null, [idColumn]: item[idColumn],
          slot_id: item_type === 'service' ? slot_id ?? null : null,
          unit_price: unitPrice, quantity, sub_total: money(unitPrice * quantity),
        });
      }

      const deliveryFee = needsDelivery ? DELIVERY_FEE : 0;
      const order = await this.create({
        customer_id: user.customer_id,
        provider_id: providerId,
        delivery_address_id: delivery_address_id ?? null,
        special_instruction: special_instruction ?? null,
        sub_total_amount: money(subTotal),
        delivery_fee: deliveryFee,
        total_amount: money(subTotal + deliveryFee),
      }, db);
      order.items = [];
      for (const line of lines) {
        order.items.push(await OrderItem.create({ ...line, order_id: order.order_id }, db));
      }
      await query(
        'INSERT INTO payment_transactions (order_id, user_id, amount, payment_method) VALUES (?, ?, ?, ?)',
        [order.order_id, user.user_id, order.total_amount, payment_method], db
      );
      await query('INSERT INTO order_status_history (order_id, status, changed_by, changed_at) VALUES (?, ?, ?, ?)',
        [order.order_id, 'pending', user.user_id, order.order_date], db);
      return order;
    });
  }

  async findForUser(user, status) {
    const rows = await query(
      `${SELECT} ${MINE} AND (? IS NULL OR o.status = ?) ORDER BY o.order_date DESC, o.order_id DESC`,
      [user.customer_id, user.provider_id, status, status]
    );
    return rows.map(withFlag);
  }

  // With everything the order page shows. Returns undefined if the user is not part of the order.
  async findOneForUser(user, orderId) {
    const order = await one(`${SELECT} ${MINE} AND o.order_id = ?`, [user.customer_id, user.provider_id, orderId]);
    return order && this.details(order);
  }

  // Any order, for the admin.
  async findFull(orderId) {
    const order = await one(`${SELECT} WHERE o.order_id = ?`, [orderId]);
    return order && this.details(order);
  }

  // Adds the lines, every status step (with who made it), the payments, the review and the chat between the two.
  async details(order) {
    const [items, history, payments, review, chat] = await Promise.all([
      OrderItem.findByOrder(order.order_id),
      query(
        `SELECT h.status, h.note, h.changed_at, u.full_name AS changed_by_name, u.user_type AS changed_by_role
         FROM order_status_history h LEFT JOIN users u ON u.user_id = h.changed_by
         WHERE h.order_id = ? ORDER BY h.changed_at, h.history_id`, [order.order_id]),
      query('SELECT * FROM payment_transactions WHERE order_id = ? ORDER BY transaction_id', [order.order_id]),
      one('SELECT * FROM reviews WHERE order_id = ?', [order.order_id]),
      one('SELECT conversation_id FROM chat_conversations WHERE customer_id = ? AND provider_id = ?', [order.customer_id, order.provider_id]),
    ]);
    return { ...withFlag(order), items, history, payments, payment: payments.at(-1) ?? null, review: review ?? null, conversation_id: chat?.conversation_id ?? null };
  }

  // Moves the order to `status` and writes the step to its history.
  //   cancelled: puts the stock back and frees booked slots.
  //   completed: the provider was paid at the door, so a pending payment becomes paid.
  // estimated_delivery (optional) sets or clears the expected time.
  setStatus(orderId, status, { userId, note, estimated_delivery } = {}) {
    return transaction(async (db) => {
      if (status === 'cancelled') {
        for (const { table, idColumn } of [FoodItem, CraftItem]) {
          await query(
            `UPDATE ${table} t
             JOIN (SELECT ${idColumn}, SUM(quantity) AS qty FROM order_items WHERE order_id = ? GROUP BY ${idColumn}) oi
               ON t.${idColumn} = oi.${idColumn}
             SET t.stock_quantity = t.stock_quantity + oi.qty`,
            [orderId], db
          );
        }
        await query('UPDATE appointment_slots SET is_booked = FALSE WHERE slot_id IN (SELECT slot_id FROM order_items WHERE order_id = ?)', [orderId], db);
      }
      if (status === 'completed') {
        await query("UPDATE payment_transactions SET payment_status = 'success' WHERE order_id = ? AND payment_status = 'pending'", [orderId], db);
      }
      await query('UPDATE orders SET status = ? WHERE order_id = ?', [status, orderId], db);
      if (estimated_delivery !== undefined) await this.setEstimate(orderId, estimated_delivery, db);
      await query('INSERT INTO order_status_history (order_id, status, changed_by, note) VALUES (?, ?, ?, ?)',
        [orderId, status, userId ?? null, note ? String(note).slice(0, 255) : null], db);
      return this.findById(orderId, db);
    });
  }

  async setEstimate(orderId, value, db) {
    await query('UPDATE orders SET estimated_delivery = ? WHERE order_id = ?', [toDateTime(value), orderId], db);
    return this.findById(orderId, db);
  }
}

module.exports = new OrderModel();
