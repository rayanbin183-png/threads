const bcrypt = require('bcryptjs'),
  crypto = require('crypto'),
  jwt = require('jsonwebtoken'),
  { OAuth2Client } = require('google-auth-library'),
  User = require('../models/User'),
  Otp = require('../models/Otp'),
  { sendOtpEmail } = require('../config/mailer');
const googleClient = new OAuth2Client();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');
const passwordOk = (p) => p === p?.trim() && /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(p || '');
const pub = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone || '',
  image: u.image,
  role: u.role,
  emailVerified: u.emailVerified,
  addresses: u.addresses,
  createdAt: u.createdAt,
});
const token = (u) => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const deliveryMode = () =>
  process.env.SMTP_HOST || process.env.OTP_WEBHOOK_URL ? 'email' : 'terminal';
async function send(email, purpose, payload) {
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  const otp = await Otp.create({
    email,
    purpose,
    payload,
    codeHash: await bcrypt.hash(code, 10),
    expiresAt: new Date(Date.now() + 600000),
    purgeAt: new Date(Date.now() + 86400000),
  });
  try {
    await sendOtpEmail({ email, code, purpose });
  } catch (error) {
    await otp.deleteOne();
    throw error;
  }
  await Otp.deleteMany({ email, purpose, _id: { $ne: otp._id } });
}
exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body,
      e = (email || '').trim().toLowerCase();
    if (!name?.trim() || name.trim().length < 2 || !validEmail(e) || !passwordOk(password))
      return res.status(400).json({
        message:
          'Enter a name and valid email; password must be 8+ characters, include a number, and have no leading or trailing spaces.',
      });
    if (await User.exists({ email: e }))
      return res.status(409).json({ message: 'An account with this email already exists.' });
    await send(e, 'register', { name: name.trim(), passwordHash: await bcrypt.hash(password, 12) });
    res.json({
      message: 'Verification email sent. The code expires in 10 minutes.',
      delivery: 'email',
    });
  } catch (e) {
    next(e);
  }
};
exports.verifyRegistration = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase(),
      o = await Otp.findOne({ email, purpose: 'register' }).sort({ createdAt: -1 });
    if (!o || o.expiresAt < new Date())
      return res.status(400).json({ message: 'Code expired. Request a new one.' });
    if (++o.attempts > 5) {
      await o.deleteOne();
      return res.status(429).json({ message: 'Too many attempts. Request a new code.' });
    }
    if (
      !/^\d{6}$/.test(String(req.body.code)) ||
      !(await bcrypt.compare(String(req.body.code), o.codeHash))
    ) {
      await o.save();
      return res.status(400).json({ message: 'That verification code is incorrect.' });
    }
    if (await User.exists({ email }))
      return res.status(409).json({ message: 'An account with this email already exists.' });
    const u = await User.create({
      name: o.payload.name,
      email,
      password: o.payload.passwordHash,
      emailVerified: true,
    });
    await o.deleteOne();
    res.status(201).json({ token: token(u), user: pub(u) });
  } catch (e) {
    next(e);
  }
};
exports.resend = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase(),
      purpose = req.body.purpose;
    if (!validEmail(email) || !['register', 'reset'].includes(purpose))
      return res.status(400).json({ message: 'Invalid request.' });
    const old = await Otp.findOne({ email, purpose }).sort({ createdAt: -1 });
    if (old && Date.now() - old.createdAt.getTime() < 30000)
      return res
        .status(429)
        .json({ message: 'Please wait 30 seconds before requesting another code.' });
    if (purpose === 'register') {
      if (await User.exists({ email }))
        return res.status(409).json({ message: 'An account with this email already exists.' });
      if (!old?.payload)
        return res.status(400).json({ message: 'Start registration again to receive a code.' });
      await send(email, purpose, old.payload);
    } else {
      if (await User.exists({ email })) await send(email, purpose);
      else await Otp.deleteMany({ email, purpose });
    }
    res.json({ message: 'If eligible, a new code has been sent.', delivery: deliveryMode() });
  } catch (e) {
    next(e);
  }
};
exports.login = async (req, res, next) => {
  try {
    const e = (typeof req.body.email === 'string' ? req.body.email : '').trim().toLowerCase(),
      password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!validEmail(e)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (password.length < 8)
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (password !== password.trim())
      return res
        .status(400)
        .json({ message: 'Remove spaces from the beginning or end of your password.' });
    const u = await User.findOne({ email: e }).select('+password');
    if (!u) return res.status(404).json({ message: 'This email address is not registered.' });
    if (!(await bcrypt.compare(password, u.password)))
      return res.status(401).json({ message: 'Invalid email or password.' });
    if (u.isBlocked)
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'You are blocked from this account. Contact the store administrator.',
      });
    res.json({ token: token(u), user: pub(u) });
  } catch (e) {
    next(e);
  }
};
exports.googleLogin = async (req, res, next) => {
  try {
    const credential = req.body.credential;
    if (!process.env.GOOGLE_CLIENT_ID)
      return res.status(503).json({ message: 'Google sign-in is not configured on the server.' });
    if (typeof credential !== 'string' || credential.length > 10000)
      return res.status(400).json({ message: 'A valid Google credential is required.' });
    let profile;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      profile = ticket.getPayload();
    } catch {
      return res.status(401).json({ message: 'Google sign-in could not be verified. Try again.' });
    }
    if (!profile?.sub || !profile.email || profile.email_verified !== true)
      return res.status(401).json({ message: 'Google could not verify this email address.' });
    const email = profile.email.trim().toLowerCase();
    let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email }] });
    if (user?.isBlocked)
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'You are blocked from this account. Contact the store administrator.',
      });
    if (user && user.googleId && user.googleId !== profile.sub)
      return res
        .status(409)
        .json({ message: 'This email is already connected to another Google account.' });
    if (user && !user.emailVerified)
      return res
        .status(409)
        .json({ message: 'Verify your email with your password first, then try Google sign-in.' });
    if (!user) {
      user = await User.create({
        name: (profile.name || email.split('@')[0]).slice(0, 80),
        email,
        googleId: profile.sub,
        image: profile.picture || '',
        emailVerified: true,
        password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
      });
    } else {
      user.googleId = profile.sub;
      if (!user.image && profile.picture) user.image = profile.picture;
      await user.save();
    }
    res.json({ token: token(user), user: pub(user) });
  } catch (e) {
    if (e.message?.includes('Token used too early') || e.message?.includes('Invalid token'))
      return res.status(401).json({ message: 'Google sign-in could not be verified. Try again.' });
    next(e);
  }
};
exports.forgot = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (await User.exists({ email })) await send(email, 'reset');
    res.json({
      message: 'If the account exists, a reset code has been sent.',
      delivery: deliveryMode(),
    });
  } catch (e) {
    next(e);
  }
};
exports.reset = async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase(),
      o = await Otp.findOne({ email, purpose: 'reset' }).sort({ createdAt: -1 });
    if (!o || o.expiresAt < new Date())
      return res.status(400).json({ message: 'Code expired. Request a new one.' });
    if (++o.attempts > 5) {
      await o.deleteOne();
      return res.status(429).json({ message: 'Too many attempts. Request a new code.' });
    }
    if (!(await bcrypt.compare(String(req.body.code || ''), o.codeHash))) {
      await o.save();
      return res.status(400).json({ message: 'That code is incorrect.' });
    }
    if (!passwordOk(req.body.password))
      return res
        .status(400)
        .json({ message: 'Password must be 8+ characters and include a number.' });
    const u = await User.findOne({ email });
    if (u) {
      u.password = await bcrypt.hash(req.body.password, 12);
      await u.save();
    }
    await o.deleteOne();
    res.json({ message: 'Password updated. You can now sign in.' });
  } catch (e) {
    next(e);
  }
};
exports.me = (req, res) => res.json({ user: pub(req.user) });
