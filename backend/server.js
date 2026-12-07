require('dotenv').config();

const connectDB = require('./config/db');
const createApp = require('./app');
const { expirePendingRazorpayOrders } = require('./controllers/orderController');

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');

if (!process.env.JWT_SECRET)
  throw new Error('JWT_SECRET must be configured before starting the server.');
if (process.env.NODE_ENV === 'production' && !process.env.OTP_WEBHOOK_URL && !process.env.SMTP_HOST)
  throw new Error('Configure SMTP_HOST or OTP_WEBHOOK_URL in production.');

connectDB().then(() => {
  createApp().listen(PORT, HOST, () => {
    console.log(`Server running on ${HOST}:${PORT}`);
  });
  const paymentExpiryTimer = setInterval(() => {
    expirePendingRazorpayOrders().catch((error) => console.error('Payment expiry cleanup failed:', error.message));
  }, 60 * 1000);
  paymentExpiryTimer.unref();
});
