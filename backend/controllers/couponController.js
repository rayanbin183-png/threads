const mongoose = require('mongoose');
const Coupon = require('../models/Coupon');

function publicCoupon(coupon) {
  return {
    _id: coupon._id,
    code: coupon.code,
    description: coupon.description,
    discountPercent: coupon.discountPercent,
    minOrderAmount: coupon.minOrderAmount,
    expiresAt: coupon.expiresAt,
  };
}

exports.listPublicCoupons = async (req, res, next) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({ isActive: true, startsAt: { $lte: now }, expiresAt: { $gt: now } })
      .select('code description discountPercent minOrderAmount expiresAt')
      .sort({ expiresAt: 1, code: 1 });
    res.json({ coupons: coupons.map(publicCoupon) });
  } catch (error) { next(error); }
};

exports.listAdminCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1, _id: -1 });
    res.json({ coupons });
  } catch (error) { next(error); }
};

exports.createCoupon = async (req, res, next) => {
  try {
    const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const discountPercent = Number(req.body.discountPercent);
    const minOrderAmount = Number(req.body.minOrderAmount ?? 0);
    const expiryInput = String(req.body.expiresAt || '');
    const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(expiryInput)
      ? new Date(`${expiryInput}T23:59:59.999Z`)
      : new Date(expiryInput);
    if (!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(code))
      return res.status(400).json({ message: 'Coupon codes must be 3 to 30 letters, numbers, hyphens, or underscores.' });
    if (description.length > 180)
      return res.status(400).json({ message: 'Coupon description must be 180 characters or fewer.' });
    if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 95)
      return res.status(400).json({ message: 'Discount must be a whole percentage from 1 to 95.' });
    if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0 || minOrderAmount > 10000000)
      return res.status(400).json({ message: 'Enter a valid minimum order amount.' });
    if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date())
      return res.status(400).json({ message: 'Choose an expiry date in the future.' });
    const coupon = await Coupon.create({ code, description, discountPercent, minOrderAmount, expiresAt });
    res.status(201).json({ coupon, message: `Coupon ${coupon.code} created.` });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A coupon with this code already exists.' });
    next(error);
  }
};

exports.setCouponActive = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Coupon not found.' });
    if (typeof req.body.isActive !== 'boolean')
      return res.status(400).json({ message: 'Choose whether the coupon is active.' });
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { new: true, runValidators: true });
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    res.json({ coupon, message: coupon.isActive ? 'Coupon activated.' : 'Coupon deactivated.' });
  } catch (error) { next(error); }
};
