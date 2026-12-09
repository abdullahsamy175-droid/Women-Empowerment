const router = require('express').Router();
const { auth, role } = require('../../middleware/auth.middleware');
const controller = require('./admin.controller');

router.use(auth, role('admin'));
router.get('/dashboard', controller.dashboard);
router.get('/orders/:id', controller.order);
// Accept, reject or suspend a provider: PATCH /api/providers/:id/verification
router.delete('/providers/:id', controller.removeProvider);

module.exports = router;
