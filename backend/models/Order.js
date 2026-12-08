const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  image: { type: String, default: '' },
  size: { type: String, default: '' },
  unitPrice: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  total: { type: Number, required: true, min: 0 },
});

const addressSchema = new mongoose.Schema({
  label: String, recipient: String, phone: String, line1: String, line2: String,
  city: String, state: String, postalCode: String, country: String,
}, { _id: false });

const returnRequestSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, required: true },
  productName: { type: String, required: true },
  size: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  adminNote: { type: String, default: '', maxlength: 500 },
  reviewedAt: Date,
  stockRestorationPending: { type: Boolean, default: false },
  stockRestoredAt: Date,
  refundStatus: { type: String, enum: ['not_required', 'pending', 'refunded'], default: 'not_required' },
  refundMethod: { type: String, enum: ['', 'razorpay', 'manual', 'wallet'], default: '' },
  refundProcessedAt: Date,
  razorpayRefundId: { type: String, default: '' },
}, { timestamps: true });

const historySchema = new mongoose.Schema({
  type: { type: String, required: true, maxlength: 40 },
  status: { type: String, default: '' },
  paymentStatus: { type: String, default: '' },
  message: { type: String, default: '', maxlength: 300 },
  actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
  actorRole: { type: String, enum: ['customer', 'admin', 'system', 'razorpay'], default: 'system' },
  at: { type: Date, default: Date.now },
}, { _id: false });

const schema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  idempotencyKey: { type: String, select: false },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: { type: [itemSchema], required: true },
  shippingAddress: { type: addressSchema, required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  couponCode: { type: String, default: '', maxlength: 30 },
  delivery: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['payment_pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'], default: 'processing', index: true },
  cancellationReason: { type: String, default: '', maxlength: 500 },
  paymentMethod: { type: String, enum: ['cod', 'razorpay', 'wallet'], default: 'cod' },
  paymentStatus: { type: String, enum: ['not_required', 'pending', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'not_required' },
  razorpayOrderId: { type: String, default: '' },
  razorpayPaymentId: { type: String, default: '' },
  razorpayRefundId: { type: String, default: '' },
  paymentExpiresAt: Date,
  stockCommittedAt: Date,
  stockRestoredAt: Date,
  stockRestorationPending: { type: Boolean, default: false },
  returnRequests: { type: [returnRequestSchema], default: [] },
  history: { type: [historySchema], default: [] },
}, { timestamps: true });

schema.index({ customer: 1, idempotencyKey: 1 }, {
  unique: true,
  partialFilterExpression: { idempotencyKey: { $type: 'string' } },
});

module.exports = mongoose.model('Order', schema);
