const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['credit', 'debit'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  balanceAfter: { type: Number, required: true, min: 0 },
  description: { type: String, required: true, maxlength: 180 },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  returnRequest: { type: mongoose.Schema.Types.ObjectId, default: null },
  idempotencyKey: { type: String, required: true, unique: true },
}, { timestamps: true });

schema.index({ customer: 1, createdAt: -1 });

module.exports = mongoose.model('WalletTransaction', schema);
