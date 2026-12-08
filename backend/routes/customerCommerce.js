const router = require('express').Router();
const controller = require('../controllers/customerController');
const orders = require('../controllers/orderController');
const wallet = require('../controllers/walletController');
const { auth } = require('../middleware/auth');
router.use(auth);

router.post('/products/:productId/reviews', controller.customerPostProductsProductIdReviews);
router.get('/cart', controller.customerGetCart);
router.post('/checkout/validate', controller.customerPostCheckoutValidate);
router.post('/checkout/coupon', controller.customerPostCheckoutApplyCoupon);
router.get('/wallet', wallet.getWallet);
router.post('/orders', orders.createOrder);
router.post('/orders/razorpay', orders.createRazorpayCheckout);
router.get('/orders', orders.getCustomerOrders);
router.get('/orders/:id/invoice', orders.downloadCustomerInvoice);
router.post('/orders/:id/cancel', orders.cancelCustomerOrder);
router.post('/orders/:id/razorpay/verify', orders.verifyRazorpayPayment);
router.post('/orders/:id/returns', orders.createReturnRequest);
router.post('/cart', controller.customerPostCart);
router.patch('/cart/:itemId', controller.customerPatchCartItemId);
router.delete('/cart/:itemId', controller.customerDeleteCartItemId);
router.get('/wishlist', controller.customerGetWishlist);
router.post('/wishlist/:productId', controller.customerPostWishlistProductId);
router.delete('/wishlist/:productId', controller.customerDeleteWishlistProductId);

module.exports = router;
