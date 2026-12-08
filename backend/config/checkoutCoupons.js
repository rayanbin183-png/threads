const Coupon = require('../models/Coupon');
const { calculateCheckoutTotals } = require('./checkoutPricing');

exports.checkoutTotalsForCoupon = async (rawSubtotal, rawCode = '', session = null) => {
  const subtotal = Math.round(Number(rawSubtotal || 0) * 100) / 100;
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ...calculateCheckoutTotals(subtotal), discount: 0, couponCode: '', coupon: null };
  if (!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(code))
    throw Object.assign(new Error('Enter a valid coupon code.'), { status: 400 });

  const now = new Date();
  let query = Coupon.findOne({ code, isActive: true, startsAt: { $lte: now }, expiresAt: { $gt: now } });
  if (session) query = query.session(session);
  const coupon = await query;
  if (!coupon) throw Object.assign(new Error('This coupon is invalid or has expired.'), { status: 400 });
  if (subtotal < Number(coupon.minOrderAmount || 0))
    throw Object.assign(new Error(`This coupon requires a minimum order of ₹${Number(coupon.minOrderAmount).toLocaleString('en-IN')}.`), { status: 400 });

  const discount = Math.min(subtotal, Math.round(subtotal * coupon.discountPercent) / 100);
  const totals = calculateCheckoutTotals(subtotal);
  return {
    ...totals,
    discount,
    total: Math.round((totals.total - discount) * 100) / 100,
    couponCode: coupon.code,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountPercent: coupon.discountPercent,
      minOrderAmount: coupon.minOrderAmount,
      expiresAt: coupon.expiresAt,
    },
  };
};
