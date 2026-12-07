const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');

function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );
  app.use(cors({ origin: process.env.CLIENT_URL || true }));
  app.use(express.json({
    limit: '6mb',
    verify: (req, res, buffer) => {
      if (req.originalUrl.startsWith('/api/webhooks/razorpay')) req.rawBody = Buffer.from(buffer);
    },
  }));
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 40,
      skip: (req) => req.method === 'GET' && req.path === '/me',
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res, next, options) =>
        res
          .status(options.statusCode)
          .json({ message: 'Too many authentication attempts. Wait 15 minutes and try again.' }),
    })
  );

  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/uploads', require('./routes/uploads'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api/catalog', require('./routes/catalog'));
  app.use('/api/admin/catalog/categories', require('./routes/categoryRoutes'));
  app.use('/api/admin/catalog', require('./routes/adminCatalog'));
  app.use('/api/customer', require('./routes/customerCommerce'));
  app.use('/api/webhooks', require('./routes/webhooks'));

  const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
  }

  app.get('/', (req, res) => res.json({ message: 'Threads API is running.' }));
  app.use((err, req, res, next) => {
    console.error(err);
    if (err.code === 11000 && err.keyPattern?.email)
      return res.status(409).json({ message: 'An account with this email already exists.' });
    const message = err.status
      ? err.message
      : process.env.NODE_ENV === 'development' && err.message
        ? err.message
        : 'Something went wrong. Please try again.';
    res
      .status(err.status || 500)
      .json({ message });
  });

  return app;
}

module.exports = createApp;
