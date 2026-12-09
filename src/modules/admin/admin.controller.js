const Admin = require('./admin.model');

// Admin: everything the dashboard shows (providers, customers, orders, items, commission rate).
exports.dashboard = async (req, res) => {
  res.json(await Admin.dashboard());
};

exports.removeProvider = async (req, res) => {
  if (!(await Admin.removeProvider(req.params.id))) return res.status(404).json({ message: 'Provider not found' });
  res.status(204).end();
};

exports.order = async (req, res) => {
  const order = await Admin.order(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
};
