const r = require('express').Router(),
  c = require('../controllers/authController'),
  { auth } = require('../middleware/auth');
r.post('/register', c.register);
r.post('/verify-registration', c.verifyRegistration);
r.post('/resend-otp', c.resend);
r.post('/login', c.login);
r.post('/google', c.googleLogin);
r.post('/forgot-password', c.forgot);
r.post('/reset-password', c.reset);
r.get('/me', auth, c.me);
module.exports = r;
