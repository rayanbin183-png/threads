const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const { auth } = require('../middleware/auth');
const { calculateCheckoutTotals } = require('../config/checkoutPricing');
const { checkoutTotalsForCoupon } = require('../config/checkoutCoupons');

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const MAX_CART_ITEMS = 5;
const availableFilter = { isDeleted: false, isPublished: true, isBlocked: false };
const productFields = 'name description highlights size color productType fit closure length fabric offerText price discount category stock images isPublished isBlocked isDeleted reviews';

async function readCart(user) {
  const productIds = [...new Set(user.cart
    .map((line) => String(line.product?._id || line.product))
    .filter((id) => mongoose.isValidObjectId(id)))];
  const products = await Product.find({ _id: { $in: productIds } })
    .select(productFields)
    .populate('category', 'name isDeleted');
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const quantityByProduct = new Map();
  user.cart.forEach((line) => {
    const id = String(line.product?._id || line.product);
    quantityByProduct.set(id, (quantityByProduct.get(id) || 0) + Number(line.quantity || 0));
  });

  return user.cart.map((line) => {
    const product = byId.get(String(line.product?._id || line.product));
    const quantity = Number(line.quantity || 0);
    const available = Boolean(
      product && product.isPublished && !product.isDeleted && !product.isBlocked && !product.category?.isDeleted
    );
    const unitPrice = product
      ? Math.round(Number(product.price) * (1 - Number(product.discount || 0) / 100) * 100) / 100
      : 0;
    const isValid = available && quantityByProduct.get(String(product._id)) <= product.stock;
    return {
      id: String(line._id),
      product: product ? product.toObject() : null,
      size: line.size || '',
      quantity,
      unitPrice,
      total: Math.round(unitPrice * quantity * 100) / 100,
      isValid,
      maxQuantity: available ? Math.min(10, product.stock) : 0,
    };
  });
}

exports.customerPostProductsProductIdReviews = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId))
      return res.status(404).json({ message: 'Product not found.' });
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
      return res.status(400).json({ message: 'Choose a rating from 1 to 5 stars.' });
    if (comment.length < 3 || comment.length > 1200)
      return res.status(400).json({ message: 'Review must be from 3 to 1200 characters.' });
    const product = await Product.findOne({
      _id: req.params.productId,
      isDeleted: false,
      isPublished: true,
      isBlocked: false,
    });
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    const existing = product.reviews.find((review) => String(review.customer) === String(req.user._id));
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
      existing.customerName = req.user.name;
    } else {
      product.reviews.push({ customer: req.user._id, customerName: req.user.name, rating, comment });
    }
    await product.save();
    res.status(existing ? 200 : 201).json({ message: existing ? 'Your review was updated.' : 'Thanks for your review.' });
  } catch (error) {
    next(error);
  }

};

exports.customerGetCart = async (req, res, next) => {
  try {
    res.json({ items: await readCart(req.user) });
  } catch (error) {
    next(error);
  }

};

exports.customerPostCheckoutValidate = async (req, res, next) => {
  try {
    const items = await readCart(req.user);
    const valid = items.length > 0 && items.every((item) => item.isValid);
    const totals = calculateCheckoutTotals(items.reduce((total, item) => total + item.total, 0));
    res.json({
      valid,
      items,
      itemCount: items.reduce((count, item) => count + item.quantity, 0),
      ...totals,
      message: valid
        ? 'Stock and current prices have been verified.'
        : 'Your cart has unavailable products or quantities that need attention.',
    });
  } catch (error) {
    next(error);
  }

};

exports.customerPostCheckoutApplyCoupon = async (req, res, next) => {
  try {
    const items = await readCart(req.user);
    if (!items.length || items.some((item) => !item.isValid))
      return res.status(409).json({ message: 'Review your cart before applying a coupon.' });
    const subtotal = items.reduce((total, item) => total + item.total, 0);
    const totals = await checkoutTotalsForCoupon(subtotal, req.body.code);
    res.json(totals);
  } catch (error) { next(error); }
};

exports.customerPostCart = async (req, res, next) => {
  try {
    const { productId } = req.body;
    const size = String(req.body.size || '').trim();
    const quantity = Number(req.body.quantity ?? 1);
    if (
      !mongoose.isValidObjectId(productId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    )
      return res.status(400).json({ message: 'Choose a valid product and quantity from 1 to 10.' });
    const currentTotal = req.user.cart.reduce((sum, item) => sum + item.quantity, 0);
    if (currentTotal + quantity > MAX_CART_ITEMS)
      return res.status(409).json({ message: `Your cart can contain up to ${MAX_CART_ITEMS} items.` });
    const product = await Product.findOne({ _id: productId, ...availableFilter }).populate(
      'category',
      'isDeleted'
    );
    if (!product || product.category?.isDeleted)
      return res.status(409).json({ message: 'This product is currently unavailable.' });
    if (!STANDARD_SIZES.includes(size))
      return res.status(400).json({ message: 'Choose an available product size.' });
    const line = req.user.cart.find((item) => String(item.product) === String(product._id) && (item.size || '') === size);
    const nextQuantity = (line?.quantity || 0) + quantity;
    const productQuantity = req.user.cart
      .filter((item) => String(item.product) === String(product._id))
      .reduce((sum, item) => sum + item.quantity, 0);
    if (nextQuantity > 10)
      return res.status(409).json({ message: 'You can add up to 10 of one size per product.' });
    if (productQuantity + quantity > product.stock)
      return res
        .status(409)
        .json({ message: `Only ${product.stock - productQuantity} more can be added to your cart.` });
    if (line) line.quantity = nextQuantity;
    else req.user.cart.push({ product: product._id, size, quantity });
    req.user.wishlist = req.user.wishlist.filter((id) => String(id) !== String(product._id));
    await req.user.save();
    res.status(201).json({ items: await readCart(req.user) });
  } catch (error) {
    next(error);
  }

};

exports.customerPatchCartItemId = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId))
      return res.status(404).json({ message: 'This item is no longer in your cart.' });
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10)
      return res.status(400).json({ message: 'Quantity must be from 1 to 10.' });
    const line = req.user.cart.find((item) => String(item._id) === req.params.itemId || String(item.product) === req.params.itemId);
    if (!line) return res.status(404).json({ message: 'This item is no longer in your cart.' });
    const otherCartQuantity = req.user.cart
      .filter((item) => String(item._id) !== String(line._id))
      .reduce((sum, item) => sum + item.quantity, 0);
    const isDecrease = quantity < line.quantity;
    if (!isDecrease && otherCartQuantity + quantity > MAX_CART_ITEMS)
      return res.status(409).json({ message: `Your cart can contain up to ${MAX_CART_ITEMS} items.` });
    if (isDecrease) {
      line.quantity = quantity;
      await req.user.save();
      return res.json({ items: await readCart(req.user) });
    }
    const product = await Product.findOne({ _id: line.product, ...availableFilter });
    if (!product)
      return res.status(409).json({ message: 'This product is currently unavailable.' });
    if (quantity > product.stock)
      return res.status(409).json({ message: `Only ${product.stock} are currently in stock.` });
    const otherSizeQuantity = req.user.cart
      .filter((item) => String(item.product) === String(product._id) && String(item._id) !== String(line._id))
      .reduce((sum, item) => sum + item.quantity, 0);
    if (otherSizeQuantity + quantity > product.stock)
      return res.status(409).json({ message: `Only ${Math.max(0, product.stock - otherSizeQuantity)} can be in your cart across all sizes.` });
    line.quantity = quantity;
    await req.user.save();
    res.json({ items: await readCart(req.user) });
  } catch (error) {
    next(error);
  }

};

exports.customerDeleteCartItemId = async (req, res, next) => {
  try {
    req.user.cart = req.user.cart.filter((line) => String(line._id) !== req.params.itemId && String(line.product?._id || line.product) !== req.params.itemId);
    await req.user.save();
    res.json({ items: await readCart(req.user) });
  } catch (error) {
    next(error);
  }

};

exports.customerGetWishlist = async (req, res, next) => {
  try {
    await req.user.populate({
      path: 'wishlist',
      select: productFields,
      populate: { path: 'category', select: 'name isDeleted' },
    });
    const products = req.user.wishlist
      .filter(
        (product) =>
          product &&
          product.isPublished &&
          !product.isDeleted &&
          !product.isBlocked &&
          !product.category?.isDeleted
      )
      .map((product) => ({
        ...product.toObject(),
        isAvailable: product.stock > 0,
      }));
    res.json({ products });
  } catch (error) {
    next(error);
  }

};

exports.customerPostWishlistProductId = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId))
      return res.status(400).json({ message: 'Choose a valid product.' });
    const product = await Product.findOne({
      _id: req.params.productId,
      ...availableFilter,
    }).populate('category', 'isDeleted');
    if (!product || product.category?.isDeleted)
      return res.status(409).json({ message: 'This product is currently unavailable.' });
    if (!req.user.wishlist.some((id) => String(id) === String(product._id)))
      req.user.wishlist.push(product._id);
    await req.user.save();
    res.status(201).json({ message: 'Saved to your wishlist.' });
  } catch (error) {
    next(error);
  }

};

exports.customerDeleteWishlistProductId = async (req, res, next) => {
  try {
    req.user.wishlist = req.user.wishlist.filter(
      (id) => String(id?._id || id) !== req.params.productId
    );
    await req.user.save();
    res.json({ message: 'Removed from your wishlist.' });
  } catch (error) {
    next(error);
  }

};
