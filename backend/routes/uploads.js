const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { createUploadSignature } = require('../config/cloudinary');

router.post('/signature', auth, (req, res) => {
  const { kind } = req.body || {};
  if (!['product', 'profile'].includes(kind))
    return res.status(400).json({ message: 'Choose a valid image upload type.' });
  if (kind === 'product' && req.user.role !== 'admin')
    return res.status(403).json({ message: 'Administrator access is required to upload product images.' });

  const upload = createUploadSignature(kind);
  if (!upload)
    return res.status(503).json({ message: 'Cloudinary is not configured on the server yet.' });

  res.json(upload);
});

module.exports = router;
