const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

const pageNumber = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
const pageSize = (value) => Math.min(50, Math.max(1, Number.parseInt(value, 10) || 10));
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.list = async (req, res, next) => {
  try {
    const page = pageNumber(req.query.page);
    const limit = pageSize(req.query.limit);
    const search = String(req.query.search || '')
      .trim()
      .slice(0, 100);
    const filter = { isDeleted: false };
    if (search) {
      const safe = escapeRegex(search);
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { description: { $regex: safe, $options: 'i' } },
      ];
    }
    const [categories, total] = await Promise.all([
      Category.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Category.countDocuments(filter),
    ]);
    res.json({ categories, total, page, pages: Math.ceil(total / limit), limit });
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (name.length < 2 || name.length > 60 || description.length > 300)
      return res.status(400).json({
        message: 'Category name must be 2 to 60 characters; description can be up to 300.',
      });
    if (
      await Category.exists({
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
        isDeleted: false,
      })
    )
      return res.status(409).json({ message: 'An active category with this name already exists.' });
    const category = await Category.create({ name, description });
    res.status(201).json({ category });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Category not found.' });
    const category = await Category.findOne({ _id: req.params.id, isDeleted: false });
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    const name = req.body.name === undefined ? category.name : String(req.body.name).trim();
    const description =
      req.body.description === undefined
        ? category.description
        : String(req.body.description).trim();
    if (name.length < 2 || name.length > 60 || description.length > 300)
      return res.status(400).json({
        message: 'Category name must be 2 to 60 characters; description can be up to 300.',
      });
    if (
      await Category.exists({
        _id: { $ne: category._id },
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
        isDeleted: false,
      })
    )
      return res.status(409).json({ message: 'An active category with this name already exists.' });
    category.name = name;
    category.description = description;
    await category.save();
    res.json({ category });
  } catch (error) {
    next(error);
  }
};

exports.archive = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: 'Category not found.' });
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    await Product.updateMany({ category: category._id }, { isPublished: false });
    res.json({ message: 'Category archived. Its products are no longer listed.' });
  } catch (error) {
    next(error);
  }
};
