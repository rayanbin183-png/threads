const r = require('express').Router(),
  bcrypt = require('bcryptjs'),
  User = require('../models/User'),
  { auth, admin } = require('../middleware/auth');
const orders = require('../controllers/orderController');
const inventory = require('../controllers/inventoryController');
const coupons = require('../controllers/couponController');
r.use(auth, admin);
r.get('/coupons', coupons.listAdminCoupons);
r.post('/coupons', coupons.createCoupon);
r.patch('/coupons/:id', coupons.setCouponActive);
r.get('/orders', orders.getAdminOrders);
r.patch('/orders/:id', orders.updateAdminOrder);
r.get('/returns', orders.getAdminReturnRequests);
r.patch('/returns/:id', orders.reviewReturnRequest);
r.post('/returns/:id/refund', orders.markManualReturnRefund);
r.get('/inventory', inventory.listInventory);
r.patch('/inventory/:id', inventory.adjustInventory);
r.post('/users', async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim(),
      email = (req.body.email || '').trim().toLowerCase(),
      password = req.body.password || '';
    if (
      name.length < 2 ||
      name.length > 80 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(password)
    )
      return res.status(400).json({
        message:
          'Enter a name, valid email, and password with at least 8 characters including a number.',
      });
    if (await User.exists({ email }))
      return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 12),
        emailVerified: true,
        role: 'customer',
      }),
      safe = await User.findById(user.id).select('-addresses -googleId');
    res.status(201).json({ user: safe, message: 'Customer account created.' });
  } catch (e) {
    next(e);
  }
});
r.get('/users', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1),
      limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10)),
      q = (req.query.search || '').trim(),
      safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      filter = {
        role: 'customer',
        ...(q
          ? {
              $or: [
                { name: { $regex: safe, $options: 'i' } },
                { email: { $regex: safe, $options: 'i' } },
              ],
            }
          : {}),
      },
      [users, total] = await Promise.all([
        User.find(filter)
          .select('-addresses')
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        User.countDocuments(filter),
      ]);
    res.json({ users, total, page, pages: Math.ceil(total / limit), limit });
  } catch (e) {
    next(e);
  }
});
r.patch('/users/:id/block', async (req, res, next) => {
  try {
    const u = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'customer' },
      { isBlocked: !!req.body.blocked },
      { new: true }
    ).select('-addresses');
    if (!u) return res.status(404).json({ message: 'Customer account not found.' });
    res.json({ user: u, message: u.isBlocked ? 'Customer blocked.' : 'Customer unblocked.' });
  } catch (e) {
    next(e);
  }
});
module.exports = r;
