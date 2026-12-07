require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Set ADMIN_EMAIL to a valid email.');
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.');

  await mongoose.connect(process.env.MONGO_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    existing.password = passwordHash;
    existing.role = 'admin';
    existing.emailVerified = true;
    existing.isBlocked = false;
    await existing.save();
  } else {
    await User.create({
      name: 'Rayan',
      email,
      password: passwordHash,
      role: 'admin',
      emailVerified: true,
      isBlocked: false,
    });
  }
  console.log(`Admin account ready for ${email}. Password stored as a bcrypt hash.`);
}

seedAdmin()
  .catch((error) => {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
