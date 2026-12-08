const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 3, maxlength: 30 },
  description: { type: String, trim: true, maxlength: 180, default: '' },
  discountPercent: { type: Number, required: true, min: 1, max: 95, validate: Number.isInteger },
  minOrderAmount: { type: Number, default: 0, min: 0 },
  startsAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

schema.index({ isActive: 1, startsAt: 1, expiresAt: 1 });

module.exports = mongoose.model('Coupon', schema);
