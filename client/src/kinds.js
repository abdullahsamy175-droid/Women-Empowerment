// Same flat fee as order.model.js; the backend's total is the one that counts.
export const DELIVERY_FEE = 20;

// The three things providers sell. Each has its own URL, id column and price column on the backend.
export const KINDS = {
  food: { path: '/foods', id: 'food_item_id', price: 'price', label: 'Homemade food', category: 'Homemade Food' },
  craft: { path: '/crafts', id: 'craft_item_id', price: 'price', label: 'Handmade crafts', category: 'Handmade Products' },
  service: { path: '/services', id: 'service_id', price: 'hourly_rate', label: 'Home services', category: 'Household Services' },
};
