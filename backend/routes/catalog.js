const router = require('express').Router();
const controller = require('../controllers/catalogController');
const coupons = require('../controllers/couponController');

router.get('/coupons', coupons.listPublicCoupons);
router.get('/categories', controller.catalogGetCategories);
router.get('/products', controller.catalogGetProducts);
router.get('/products/:id', controller.catalogGetProductsId);

module.exports = router;
