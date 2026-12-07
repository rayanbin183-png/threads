const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Otp = require('../models/Otp');
const { sendOtpEmail } = require('../config/mailer');
const { validatePostalAddress, lookupIndianPinCode } = require('../config/postalCode');
const { validatePhoneForCountry } = require('../config/phoneValidation');
const { isCloudinaryImageUrl } = require('../config/cloudinary');
const addressFields = [
  'label',
  'recipient',
  'phone',
  'line1',
  'line2',
  'city',
  'state',
  'postalCode',
  'country',
];
async function validateAddress(address) {
  const required = [
    'label',
    'recipient',
    'phone',
    'line1',
    'city',
    'state',
    'postalCode',
    'country',
  ];
  for (const key of required) {
    if (typeof address[key] !== 'string' || !address[key].trim())
      return `${key === 'label' ? 'First Name' : key === 'recipient' ? 'Second Name' : key} is required.`;
  }
  const value = Object.fromEntries(
    addressFields.map((key) => [key, String(address[key] || '').trim()])
  );
  if (value.label.length > 40) return 'First Name must be 40 characters or fewer.';
  if (value.recipient.length > 80) return 'Second Name must be 80 characters or fewer.';
  if (value.phone.length > 20) return 'Phone number must be 20 characters or fewer.';
  const phoneError = validatePhoneForCountry(value.phone, value.country);
  if (phoneError) return phoneError;
  if (value.line1.length < 5 || value.line1.length > 120)
    return 'Address line 1 must be 5 to 120 characters.';
  if (value.line2.length > 120) return 'Address line 2 must be 120 characters or fewer.';
  for (const key of ['city', 'state', 'country']) {
    if (value[key].length < 2 || value[key].length > 60)
      return `${key[0].toUpperCase() + key.slice(1)} must be 2 to 60 characters.`;
  }
  const postalCodeError = await validatePostalAddress(value);
  if (postalCodeError) return postalCodeError;
  return '';
}

exports.profileGetPincode = async (req, res, next) => {
  try {
    const code = String(req.params.pincode || '');
    if (!/^[1-9]\d{5}$/.test(code)) return res.status(400).json({ message: 'Enter a valid 6-digit Indian PIN code.' });
    const locations = await lookupIndianPinCode(code);
    if (!locations.length) return res.status(404).json({ message: 'We could not find this Indian PIN code.' });
    res.json({ locations });
  } catch (error) { next(error); }
};

exports.profileDelete = async (req, res, next) => {
  try {
    if (req.user.role !== 'customer')
      return res.status(403).json({ message: 'Only customer accounts can be deleted here.' });
    await Otp.deleteMany({ $or: [{ email: req.user.email }, { 'payload.userId': req.user.id }] });
    await req.user.deleteOne();
    res.json({ message: 'Your account has been deleted.' });
  } catch (e) {
    next(e);
  }

};

exports.profilePatch = async (req, res, next) => {
  try {
    const { name, image, phone } = req.body;
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.length > 80)
        return res.status(400).json({ message: 'Name must be 2 to 80 characters.' });
      req.user.name = name.trim();
    }
    if (phone !== undefined) {
      const cleanedPhone = typeof phone === 'string' ? phone.trim() : null;
      const digits = cleanedPhone?.replace(/\D/g, '') || '';
      if (
        cleanedPhone === null ||
        cleanedPhone.length > 20 ||
        (cleanedPhone &&
          (!/^[+\d\s().-]+$/.test(cleanedPhone) || digits.length < 7 || digits.length > 15))
      )
        return res.status(400).json({ message: 'Enter a valid phone number with 7 to 15 digits.' });
      req.user.phone = cleanedPhone;
    }
    if (image !== undefined) {
      const legacyImage =
        typeof image === 'string' &&
        image.length <= 500000 &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image);
      if (!legacyImage && !isCloudinaryImageUrl(image))
        return res.status(400).json({ message: 'Profile image is too large or invalid.' });
      req.user.image = image;
    }
    await req.user.save();
    res.json({ user: req.user });
  } catch (e) {
    next(e);
  }

};

exports.profilePostChangePassword = async (req, res, next) => {
  try {
    const u = await User.findById(req.user.id).select('+password');
    if (!(await bcrypt.compare(req.body.currentPassword || '', u.password)))
      return res.status(400).json({ message: 'Current password is incorrect.' });
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(req.body.newPassword || ''))
      return res
        .status(400)
        .json({ message: 'New password must be 8+ characters and include a number.' });
    u.password = await bcrypt.hash(req.body.newPassword, 12);
    await u.save();
    res.json({ message: 'Password changed.' });
  } catch (e) {
    next(e);
  }

};

exports.profilePostChangeEmail = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ message: 'Enter a valid email address.' });
    if (await User.exists({ email }))
      return res.status(409).json({ message: 'That email is already in use.' });
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    await Otp.deleteMany({ email, purpose: 'email-change' });
    const otp = await Otp.create({
      email,
      purpose: 'email-change',
      payload: { userId: req.user.id },
      codeHash: await bcrypt.hash(code, 10),
      expiresAt: new Date(Date.now() + 600000),
      purgeAt: new Date(Date.now() + 86400000),
    });
    try {
      await sendOtpEmail({ email, code, purpose: 'email-change' });
    } catch (error) {
      await otp.deleteOne();
      throw error;
    }
    res.json({ message: 'Verification code sent. It expires in 10 minutes.' });
  } catch (e) {
    next(e);
  }

};

exports.profilePostVerifyEmail = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase(),
      o = await Otp.findOne({ email, purpose: 'email-change' }).sort({ createdAt: -1 });
    if (!o || o.expiresAt < new Date() || o.payload?.userId !== req.user.id)
      return res.status(400).json({ message: 'Code expired or invalid.' });
    if (++o.attempts > 5) {
      await o.deleteOne();
      return res.status(429).json({ message: 'Too many attempts.' });
    }
    if (!(await bcrypt.compare(String(req.body.code || ''), o.codeHash))) {
      await o.save();
      return res.status(400).json({ message: 'That code is incorrect.' });
    }
    if (await User.exists({ email }))
      return res.status(409).json({ message: 'That email is already in use.' });
    req.user.email = email;
    req.user.emailVerified = true;
    await req.user.save();
    await o.deleteOne();
    res.json({ message: 'Email updated and verified.', user: req.user });
  } catch (e) {
    next(e);
  }

};

exports.profilePostAddresses = async (req, res, next) => {
  try {
    const a = Object.fromEntries(addressFields.map((key) => [key, req.body[key] ?? '']));
    const validationError = await validateAddress(a);
    if (validationError) return res.status(400).json({ message: validationError });
    addressFields.forEach((key) => {
      if (typeof a[key] === 'string') a[key] = a[key].trim();
    });
    if (a.isDefault) req.user.addresses.forEach((x) => (x.isDefault = false));
    if (!req.user.addresses.length) a.isDefault = true;
    req.user.addresses.push(a);
    await req.user.save();
    res.status(201).json({ addresses: req.user.addresses });
  } catch (e) {
    next(e);
  }

};

exports.profilePatchAddressesId = async (req, res, next) => {
  try {
    const a = req.user.addresses.id(req.params.id);
    if (!a) return res.status(404).json({ message: 'Address not found.' });
    if (addressFields.some((key) => req.body[key] !== undefined)) {
      const candidate = { ...a.toObject(), ...req.body };
      const validationError = await validateAddress(candidate);
      if (validationError) return res.status(400).json({ message: validationError });
      addressFields.forEach((key) => {
        if (req.body[key] !== undefined) req.body[key] = String(req.body[key]).trim();
      });
    }
    if (req.body.isDefault) req.user.addresses.forEach((x) => (x.isDefault = false));
    Object.assign(
      a,
      Object.fromEntries(
        [...addressFields, 'isDefault']
          .filter((key) => req.body[key] !== undefined)
          .map((key) => [key, req.body[key]])
      )
    );
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  } catch (e) {
    next(e);
  }

};

exports.profileDeleteAddressesId = async (req, res, next) => {
  try {
    const a = req.user.addresses.id(req.params.id);
    if (!a) return res.status(404).json({ message: 'Address not found.' });
    const was = a.isDefault;
    a.deleteOne();
    if (was && req.user.addresses.length) req.user.addresses[0].isDefault = true;
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  } catch (e) {
    next(e);
  }

};
