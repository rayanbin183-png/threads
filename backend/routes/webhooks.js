const router = require('express').Router();
const orders = require('../controllers/orderController');

router.post('/razorpay', orders.handleRazorpayWebhook);

module.exports = router;
