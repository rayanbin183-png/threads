const mongoose = require('mongoose');
const address = new mongoose.Schema(
  {
    label: { type: String, default: 'Home' },
    recipient: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: String,
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    password: { type: String, required: true, select: false },
    googleId: { type: String, unique: true, sparse: true },
    image: { type: String, default: '' },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    isBlocked: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    walletBalance: { type: Number, min: 0, default: 0 },
    addresses: [address],
    cart: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        size: { type: String, trim: true, default: '' },
        quantity: { type: Number, min: 1, max: 10, default: 1 },
      },
    ],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true }
);
module.exports = mongoose.model('User', schema);
