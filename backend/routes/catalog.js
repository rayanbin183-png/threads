const router = require('express').Router();
const controller = require('../controllers/catalogController');

router.get('/categories', controller.catalogGetCategories);
router.get('/products', controller.catalogGetProducts);
router.get('/products/:id', controller.catalogGetProductsId);

module.exports = router;
