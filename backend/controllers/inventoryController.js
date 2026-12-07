const mongoose = require('mongoose');
const Product = require('../models/Product');

async function adjustStockOnce(productId, adjustment, operationKey, includeArchived = false, session = null) {
  const filter = { _id: productId, stockAdjustmentKeys: { $ne: operationKey }, ...(includeArchived ? {} : { isDeleted: false }) };
  if (adjustment < 0) filter.stock = { $gte: Math.abs(adjustment) };
  const product = await Product.findOneAndUpdate(
    filter,
    { $inc: { stock: adjustment }, $addToSet: { stockAdjustmentKeys: operationKey } },
    { new: true, ...(session ? { session } : {}) }
  ).populate('category', 'name');
  if (product) return { product, applied: true };

  const currentQuery = Product.findOne({ _id: productId, ...(includeArchived ? {} : { isDeleted: false }) }).select('+stockAdjustmentKeys').populate('category', 'name');
  if (session) currentQuery.session(session);
  const current = await currentQuery;
  if (!current) return { product: null, applied: false };
  if (current.stockAdjustmentKeys.includes(operationKey)) {
    current.set('stockAdjustmentKeys', undefined);
    return { product: current, applied: false };
  }
  return { product: null, applied: false, insufficientStock: adjustment < 0 };
}

module.exports.adjustStockOnce = adjustStockOnce;
module.exports.hasStockAdjustmentKey = async (productId, operationKey, session = null) => {
  const query = Product.exists({ _id: productId, stockAdjustmentKeys: operationKey });
  if (session) query.session(session);
  return Boolean(await query);
};

exports.listInventory = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = { isDeleted: false };
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = { $regex: escaped, $options: 'i' };
    }
    const lowStock = String(req.query.lowStock || '') === 'true';
    if (lowStock) filter.stock = { $lte: Math.min(1000, Math.max(0, parseInt(req.query.threshold, 10) || 5)) };
    const [products, total] = await Promise.all([
      Product.find(filter).populate('category', 'name').sort({ stock: 1, name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ products, total, page, pages: Math.ceil(total / limit), limit });
  } catch (error) { next(error); }
};

exports.adjustInventory = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Product not found.' });
    const adjustment = Number(req.body.adjustment);
    const operationKey = String(req.get('Idempotency-Key') || '').trim();
    if (operationKey.length < 16 || operationKey.length > 120)
      return res.status(400).json({ message: 'A valid Idempotency-Key header is required for stock adjustments.' });
    if (!Number.isInteger(adjustment) || adjustment === 0 || Math.abs(adjustment) > 1000000)
      return res.status(400).json({ message: 'Enter a whole-number stock adjustment from -1,000,000 to 1,000,000, excluding zero.' });
    const { product, applied } = await adjustStockOnce(req.params.id, adjustment, operationKey);
    if (!product) {
      const exists = await Product.exists({ _id: req.params.id, isDeleted: false });
      return res.status(exists ? 409 : 404).json({ message: exists ? 'Stock cannot be reduced below zero.' : 'Product not found.' });
    }
    res.json({ product, message: applied ? `Stock adjusted by ${adjustment > 0 ? '+' : ''}${adjustment}.` : 'This stock adjustment was already applied.' });
  } catch (error) { next(error); }
};
