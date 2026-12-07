const mongoose = require('mongoose');
const reviewSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 1200 },
  },
  { timestamps: true }
);

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    highlights: [{ type: String, trim: true, maxlength: 100 }],
    size: { type: String, trim: true, maxlength: 40, default: '' },
    color: { type: String, trim: true, maxlength: 40, default: '' },
    productType: { type: String, trim: true, maxlength: 80, default: '' },
    fit: { type: String, trim: true, maxlength: 80, default: '' },
    closure: { type: String, trim: true, maxlength: 80, default: '' },
    length: { type: String, trim: true, maxlength: 80, default: '' },
    fabric: { type: String, trim: true, maxlength: 160, default: '' },
    offerText: { type: String, trim: true, maxlength: 120, default: 'BUY 3 & GET 20% OFF' },
    reviews: { type: [reviewSchema], default: [] },
    price: { type: Number, required: true, min: 0.01 },
    discount: { type: Number, default: 0, min: 0, max: 95 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
    stockAdjustmentKeys: { type: [String], default: [], select: false },
    images: [{ type: String, maxlength: 500000 }],
    isPublished: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

schema.index({ name: 'text', description: 'text' });
schema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('Product', schema);
