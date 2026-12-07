const router = require('express').Router();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { auth, admin } = require('../middleware/auth');
const { isCloudinaryImageUrl } = require('../config/cloudinary');

router.use(auth, admin);

const STANDARD_SIZES = 'S, M, L, XL, XXL';

const getPage = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
const getLimit = (value) => Math.min(50, Math.max(1, Number.parseInt(value, 10) || 10));
const searchFilter = (query, fields) => {
  const text = String(query || '')
    .trim()
    .slice(0, 100);
  if (!text) return {};
  const safe = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { $or: fields.map((field) => ({ [field]: { $regex: safe, $options: 'i' } })) };
};
const validImage = (image) =>
  typeof image === 'string' &&
  ((image.length <= 500000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image)) ||
    isCloudinaryImageUrl(image));
function validateProduct(data) {
  if (typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.trim().length > 120)
    return 'Product name must be 2 to 120 characters.';
  if (
    typeof data.description !== 'string' ||
    data.description.trim().length < 5 ||
    data.description.length > 3000
  )
    return 'Description must be 5 to 3000 characters.';
  if (!mongoose.isValidObjectId(data.category)) return 'Choose a valid category.';
  if (!Number.isFinite(Number(data.price)) || Number(data.price) <= 0)
    return 'Price must be greater than zero.';
  if (
    !Number.isFinite(Number(data.discount)) ||
    Number(data.discount) < 0 ||
    Number(data.discount) > 95
  )
    return 'Discount must be from 0 to 95 percent.';
  if (!Number.isInteger(Number(data.stock)) || Number(data.stock) < 0)
    return 'Stock must be a whole number of zero or more.';
  if (
    !Array.isArray(data.images) ||
    data.images.length < 1 ||
    data.images.length > 5 ||
    data.images.some((image) => !validImage(image))
  )
    return 'Add 1 to 5 valid JPEG, PNG, or WebP product images.';
  if (
    data.highlights !== undefined &&
    (!Array.isArray(data.highlights) ||
      data.highlights.length > 8 ||
      data.highlights.some((item) => typeof item !== 'string' || item.trim().length > 100))
  )
    return 'Add up to 8 product highlights (100 characters each).';
  return '';
}

router.get('/products', async (req, res, next) => {
  try {
    const page = getPage(req.query.page);
    const limit = getLimit(req.query.limit);
    const filter = { isDeleted: false, ...searchFilter(req.query.search, ['name', 'description']) };
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name isDeleted')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ products, total, page, pages: Math.ceil(total / limit), limit });
  } catch (error) {
    next(error);
  }
});

router.post('/products', async (req, res, next) => {
  try {
    const data = req.body;
    const validationError = validateProduct(data);
    if (validationError) return res.status(400).json({ message: validationError });
    const category = await Category.exists({ _id: data.category, isDeleted: false });
    if (!category) return res.status(400).json({ message: 'Choose an active category.' });
    const product = await Product.create({
      name: data.name.trim(),
      description: data.description.trim(),
      highlights: (data.highlights || []).map((item) => item.trim()).filter(Boolean),
      size: STANDARD_SIZES,
      color: String(data.color || '').trim().slice(0, 40),
      productType: String(data.productType || '').trim().slice(0, 80),
      fit: String(data.fit || '').trim().slice(0, 80),
      closure: String(data.closure || '').trim().slice(0, 80),
      length: String(data.length || '').trim().slice(0, 80),
      fabric: String(data.fabric || '').trim().slice(0, 160),
      offerText: String(data.offerText || '').trim().slice(0, 120),
      price: Number(data.price),
      discount: Number(data.discount),
      stock: Number(data.stock),
      category: data.category,
      images: data.images,
      isPublished: data.isPublished === true,
    });
    await product.populate('category', 'name');
    res.status(201).json({ product });
  } catch (error) {
    next(error);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Product not found.' });
    const product = await Product.findOne({ _id: req.params.id, isDeleted: false });
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    const data = { ...product.toObject(), ...req.body };
    const validationError = validateProduct(data);
    if (validationError) return res.status(400).json({ message: validationError });
    const category = await Category.exists({ _id: data.category, isDeleted: false });
    if (!category) return res.status(400).json({ message: 'Choose an active category.' });
    product.name = data.name.trim();
    product.description = data.description.trim();
    product.highlights = (data.highlights || []).map((item) => item.trim()).filter(Boolean);
    product.size = STANDARD_SIZES;
    product.color = String(data.color || '').trim().slice(0, 40);
    product.productType = String(data.productType || '').trim().slice(0, 80);
    product.fit = String(data.fit || '').trim().slice(0, 80);
    product.closure = String(data.closure || '').trim().slice(0, 80);
    product.length = String(data.length || '').trim().slice(0, 80);
    product.fabric = String(data.fabric || '').trim().slice(0, 160);
    product.offerText = String(data.offerText || '').trim().slice(0, 120);
    product.price = Number(data.price);
    product.discount = Number(data.discount);
    product.stock = Number(data.stock);
    product.category = data.category;
    product.images = data.images;
    product.isPublished = data.isPublished === true;
    product.isBlocked = data.isBlocked === true;
    await product.save();
    await product.populate('category', 'name');
    res.json({ product });
  } catch (error) {
    next(error);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Product not found.' });
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true, isPublished: false },
      { new: true }
    );
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    res.json({ message: 'Product archived and removed from the store.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
