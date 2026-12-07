const mongoose = require('mongoose');
module.exports = mongoose.model(
  'Otp',
  new mongoose.Schema(
    {
      email: { type: String, required: true, lowercase: true, index: true },
      purpose: { type: String, enum: ['register', 'reset', 'email-change'], required: true },
      codeHash: { type: String, required: true },
      payload: mongoose.Schema.Types.Mixed,
      attempts: { type: Number, default: 0 },
      expiresAt: { type: Date, required: true },
      purgeAt: { type: Date, required: true, index: { expires: 0 } },
    },
    { timestamps: true }
  )
);
