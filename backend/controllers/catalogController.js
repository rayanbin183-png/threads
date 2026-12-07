const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

exports.catalogGetCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ isDeleted: false }).sort({ name: 1 }).select('name');
    res.json({ categories });
  } catch (error) {
    next(error);
  }

};

exports.catalogGetProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const query = String(req.query.search || '')
      .trim()
      .slice(0, 100);
    const searchTokens = query.split(/\s+/).filter(Boolean);
    const filter = {
      isDeleted: false,
      isPublished: true,
      isBlocked: false,
      stock: { $gt: 0 },
    };
    if (searchTokens.length) {
      const matchingCategoryIds = await Promise.all(searchTokens.map((token) => {
        const safe = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return Category.find({ isDeleted: false, name: { $regex: safe, $options: 'i' } }).distinct('_id');
      }));
      filter.$and = searchTokens.map((token, index) => {
        const safe = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {
          $or: [
            { name: { $regex: safe, $options: 'i' } },
            { description: { $regex: safe, $options: 'i' } },
            { productType: { $regex: safe, $options: 'i' } },
            { fabric: { $regex: safe, $options: 'i' } },
            { color: { $regex: safe, $options: 'i' } },
            { size: { $regex: safe, $options: 'i' } },
            { highlights: { $regex: safe, $options: 'i' } },
            ...(matchingCategoryIds[index].length
              ? [{ category: { $in: matchingCategoryIds[index] } }]
              : []),
          ],
        };
      });
    }
    if (req.query.category) {
      if (!mongoose.isValidObjectId(req.query.category))
        return res.status(400).json({ message: 'Choose a valid category.' });
      const category = await Category.exists({ _id: req.query.category, isDeleted: false });
      if (!category) return res.json({ products: [], total: 0, page, pages: 0, limit });
      filter.category = req.query.category;
    } else {
      const activeCategories = await Category.find({ isDeleted: false }).distinct('_id');
      filter.category = { $in: activeCategories };
    }
    if (req.query.minPrice !== undefined && req.query.minPrice !== '') {
      const minPrice = Number(req.query.minPrice);
      if (!Number.isFinite(minPrice) || minPrice < 0)
        return res.status(400).json({ message: 'Enter a valid minimum price.' });
      filter.price = { ...filter.price, $gte: minPrice };
    }
    if (req.query.maxPrice !== undefined && req.query.maxPrice !== '') {
      const maxPrice = Number(req.query.maxPrice);
      if (!Number.isFinite(maxPrice) || maxPrice < 0)
        return res.status(400).json({ message: 'Enter a valid maximum price.' });
      filter.price = { ...filter.price, $lte: maxPrice };
    }
    if (
      filter.price?.$gte !== undefined &&
      filter.price?.$lte !== undefined &&
      filter.price.$gte > filter.price.$lte
    )
      return res.status(400).json({ message: 'Minimum price cannot exceed maximum price.' });
    const sortOptions = {
      priceAsc: { price: 1, _id: 1 },
      priceDesc: { price: -1, _id: -1 },
      nameAsc: { name: 1, _id: 1 },
      nameDesc: { name: -1, _id: -1 },
      latest: { createdAt: -1, _id: -1 },
    };
    const sort = sortOptions[req.query.sort] || sortOptions.latest;
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ products, total, page, pages: Math.ceil(total / limit), limit });
  } catch (error) {
    next(error);
  }

};

exports.catalogGetProductsId = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Product not found.' });
    const product = await Product.findOne({
      _id: req.params.id,
      isDeleted: false,
      isPublished: true,
      isBlocked: false,
    }).populate('category', 'name isDeleted');
    if (!product || !product.category || product.category.isDeleted)
      return res.status(404).json({ message: 'This product is no longer available.' });
    const related = await Product.find({
      _id: { $ne: product._id },
      category: product.category._id,
      isDeleted: false,
      isPublished: true,
      isBlocked: false,
      stock: { $gt: 0 },
    })
      .sort({ createdAt: -1 })
      .limit(4)
      .select('name price discount images stock');
    res.json({
      product: { ...product.toObject(), isAvailable: product.stock > 0 },
      related,
    });
  } catch (error) {
    next(error);
  }

};
