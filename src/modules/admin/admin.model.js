const { query, one } = require('../../db/connection');
const Order = require('../order/order.model');

// Every food, craft and service in one shape. Services have no stock; food can be hidden.
const ITEMS = `
  SELECT 'food' AS kind, food_item_id AS item_id, provider_id, title, price, stock_quantity, is_available, image_url, created_at FROM food_items
  UNION ALL
  SELECT 'craft', craft_item_id, provider_id, title, price, stock_quantity, TRUE, image_url, created_at FROM craft_items
  UNION ALL
  SELECT 'service', service_id, provider_id, title, hourly_rate * hours_needed, NULL, TRUE, image_url, created_at FROM domestic_services`;

// Share of each completed order's subtotal (delivery fee excluded) the platform keeps. Set COMMISSION_RATE in .env.
const commissionRate = () => {
  const rate = Number(process.env.COMMISSION_RATE ?? 0.1);
  return rate >= 0 && rate <= 1 ? rate : 0.1;
};

class AdminModel {
  // Raw rows for the admin dashboard. The page totals them per date range, shop and customer.
  async dashboard() {
    const [providers, customers, orders, items] = await Promise.all([
      query(`SELECT sp.provider_id, sp.store_name, sp.verification_status, sp.rating, sp.national_id,
               u.user_id, u.full_name, u.email, u.phone_number, u.created_at AS joined,
               (SELECT COUNT(*) FROM verification_documents d WHERE d.provider_id = sp.provider_id) AS documents
             FROM service_providers sp JOIN users u ON u.user_id = sp.user_id
             ORDER BY u.created_at DESC, sp.provider_id DESC`),
      query(`SELECT c.customer_id, c.loyalty_points, u.user_id, u.full_name, u.email, u.phone_number, u.created_at AS joined,
               (SELECT a.city FROM user_addresses a WHERE a.user_id = u.user_id ORDER BY a.address_id LIMIT 1) AS city
             FROM customers c JOIN users u ON u.user_id = c.user_id
             ORDER BY u.created_at DESC, c.customer_id DESC`),
      // h: when the order first reached each step, from its history.
      query(`SELECT o.order_id, o.status, o.sub_total_amount, o.delivery_fee, o.total_amount, o.order_date,
               o.estimated_delivery, o.delivery_fee > 0 AS needs_delivery, a.city,
               h.accepted_at, h.preparing_at, h.out_at, h.done_at, h.cancelled_at,
               o.customer_id, o.provider_id, sp.store_name, u.full_name AS customer_name,
               (SELECT SUM(quantity) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_count,
               (SELECT GROUP_CONCAT(DISTINCT item_type ORDER BY item_type) FROM order_items oi WHERE oi.order_id = o.order_id) AS kinds,
               p.payment_status, p.payment_method
             FROM orders o
             JOIN service_providers sp ON sp.provider_id = o.provider_id
             JOIN customers c ON c.customer_id = o.customer_id
             JOIN users u ON u.user_id = c.user_id
             LEFT JOIN user_addresses a ON a.address_id = o.delivery_address_id
             LEFT JOIN payment_transactions p ON p.transaction_id =
               (SELECT MAX(transaction_id) FROM payment_transactions WHERE order_id = o.order_id)
             LEFT JOIN (SELECT order_id,
                 MIN(CASE WHEN status = 'accepted' THEN changed_at END) AS accepted_at,
                 MIN(CASE WHEN status = 'in_progress' THEN changed_at END) AS preparing_at,
                 MIN(CASE WHEN status = 'out_for_delivery' THEN changed_at END) AS out_at,
                 MIN(CASE WHEN status = 'completed' THEN changed_at END) AS done_at,
                 MIN(CASE WHEN status = 'cancelled' THEN changed_at END) AS cancelled_at
               FROM order_status_history GROUP BY order_id) h ON h.order_id = o.order_id
             ORDER BY o.order_date DESC, o.order_id DESC`),
      query(`SELECT i.*,
               (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi JOIN orders o ON o.order_id = oi.order_id
                 WHERE o.status <> 'cancelled' AND oi.item_type = i.kind AND
                   (CASE i.kind WHEN 'food' THEN oi.food_item_id WHEN 'craft' THEN oi.craft_item_id ELSE oi.service_id END) = i.item_id) AS sold
             FROM (${ITEMS}) i
             ORDER BY i.kind, i.title`),
    ]);
    return {
      commission_rate: commissionRate(),
      providers,
      customers,
      orders: orders.map((o) => ({ ...o, needs_delivery: Boolean(o.needs_delivery) })),
      items: items.map((i) => ({ ...i, is_available: Boolean(i.is_available) })), // UNION drops the BOOLEAN type
    };
  }

  // One order with its lines, every step, payments, review and address.
  order(orderId) {
    return Order.findFull(orderId);
  }

  // Deletes the provider's whole account: her shop, items, documents and the orders placed with her (ON DELETE CASCADE).
  async removeProvider(providerId) {
    const row = await one('SELECT user_id FROM service_providers WHERE provider_id = ?', [providerId]);
    if (!row) return false;
    await query('DELETE FROM users WHERE user_id = ?', [row.user_id]);
    return true;
  }
}

module.exports = new AdminModel();
