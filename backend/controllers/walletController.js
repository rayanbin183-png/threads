const WalletTransaction = require('../models/WalletTransaction');

exports.getWallet = async (req, res, next) => {
  try {
    const transactions = await WalletTransaction.find({ customer: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .lean();
    res.json({ balance: Number(req.user.walletBalance || 0), transactions });
  } catch (error) { next(error); }
};
