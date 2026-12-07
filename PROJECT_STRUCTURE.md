# THREADS MERN structure

This project uses the MERN stack:

```text
frontend/  React + Vite + JSX + CSS
backend/   Node.js + Express + MongoDB/Mongoose
```

## Frontend: React

```text
frontend/src/
  App.jsx                 shared app state, API calls, and route selection
  auth/                   Login, register, forgot password, OTP/reset screens
  storefront/             Home, shop, product details, cart, and wishlist screens
  profile/                Profile, addresses, security, photo crop code
  admin/                  Admin sidebar, customers, categories, products
  components/             Shared form fields, header/footer, dialogs
  validation/             Zod form validation rules
  utils/                  Browser session helpers
  styles.css              Shared CSS styles
```

Each `.jsx` file is a React component. JSX looks like HTML because React uses tags to describe the UI. It is not a separate HTML page.

## Backend: Node.js and Express

```text
backend/
  server.js               Loads environment, connects to MongoDB, and starts the listener
  app.js                  Builds Express middleware, mounts routes, and handles errors
  config/                 MongoDB and mail settings
  models/                 MongoDB Mongoose schemas and persistence
  controllers/            Request handling and business logic (auth and categories)
  routes/                 URL and HTTP method mapping to handlers
  middleware/             JWT authentication and admin authorization
  scripts/                Admin setup script
```

## Database: MongoDB

MongoDB stores documents using the Mongoose models in `backend/models/`:

- `User.js`
- `Product.js`
- `Category.js`
- `Otp.js`

## Where to start learning

1. Open `frontend/src/auth/LoginPage.jsx` to learn a single React page.
2. Open `frontend/src/storefront/CartPage.jsx` to learn another single React page.
3. Open `backend/routes/authRoutes.js`, then `backend/controllers/authController.js` to see how Express handles a request.
4. Open `backend/models/User.js` to see the MongoDB user document structure.
