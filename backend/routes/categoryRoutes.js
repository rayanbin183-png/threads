const router = require('express').Router();
const { auth, admin } = require('../middleware/auth');
const categoryController = require('../controllers/categoryController');

router.use(auth, admin);
router.get('/', categoryController.list);
router.post('/', categoryController.create);
router.patch('/:id', categoryController.update);
router.delete('/:id', categoryController.archive);

module.exports = router;
