const router = require('express').Router();
const controller = require('../controllers/profileController');
const { auth } = require('../middleware/auth');
router.use(auth);

router.delete('/', controller.profileDelete);
router.patch('/', controller.profilePatch);
router.post('/change-password', controller.profilePostChangePassword);
router.post('/change-email', controller.profilePostChangeEmail);
router.post('/verify-email', controller.profilePostVerifyEmail);
router.get('/pincode/:pincode', controller.profileGetPincode);
router.post('/addresses', controller.profilePostAddresses);
router.patch('/addresses/:id', controller.profilePatchAddressesId);
router.delete('/addresses/:id', controller.profileDeleteAddressesId);

module.exports = router;
