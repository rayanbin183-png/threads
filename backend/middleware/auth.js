const jwt = require('jsonwebtoken'),
  User = require('../models/User');
exports.auth = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    if (user.isBlocked)
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'You are blocked from this account. Contact the store administrator.',
      });
    req.user = user;
    next();
  } catch {
    return res
      .status(401)
      .json({ message: 'Your session is invalid or expired. Please sign in again.' });
  }
};
exports.admin = (req, res, next) =>
  req.user?.role === 'admin'
    ? next()
    : res.status(403).json({ message: 'Administrator access required.' });
