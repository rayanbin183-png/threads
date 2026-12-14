# THREADS storefront and account module

React frontend with a Node.js/Express API and MongoDB persistence.

## Structure

- `frontend/src/App.jsx` — storefront, login, registration/OTP, password recovery, profile/address, and admin views.
- `frontend/src/styles.css` — responsive styles based on the THREADS Figma reference.
- `frontend/src/main.jsx` — React entry point.
- `frontend/vite.config.js` — Vite React setup and `/api` proxy to Express.
- `backend/server.js` — Express API and production hosting for the built React app.
- `backend/config/mailer.js` — SMTP and webhook OTP delivery; development terminal fallback.
- `backend/controllers/authController.js` — Google ID-token verification and app-session creation.
- `backend/controllers/categoryController.js` — category listing, validation, editing, and soft deletion.
- `backend/routes/authRoutes.js` and `backend/routes/categoryRoutes.js` — authentication and admin category endpoints.
- `backend/routes/` — authentication, profile/address, and admin APIs.
- `backend/models/` — MongoDB user and OTP schemas.
- `backend/middleware/` — authentication and admin authorization.
- `backend/routes/catalog.js` and `adminCatalog.js` — public storefront catalog and admin catalog APIs.
- `backend/routes/customerCommerce.js` — signed-in customer cart and wishlist APIs.

## Install and run

1. Install Node.js and start MongoDB as a replica set. Multi-document order and inventory transactions require a replica set (MongoDB Atlas is already configured this way).
2. Copy `backend/.env.example` to `backend/.env`.
3. For local MongoDB, start `mongod` with `--replSet rs0`, run `rs.initiate()` once in `mongosh`, and set `MONGO_URI=mongodb://127.0.0.1:27017/trends?replicaSet=rs0` in `backend/.env`. Set a long random `JWT_SECRET` there too.
4. Install dependencies: `npm --prefix backend install` and `npm --prefix frontend install`.
5. Run `npm run dev` from the project root (or from `frontend/`). The frontend dev script starts Express on port 5000 and React/Vite on port 5173.
6. Open `http://localhost:5173` during development. Vite proxies `/api` requests to Express.

## Cloudinary image uploads

1. In the Cloudinary Console, copy the **Cloud name**, **API Key**, and **API Secret** from the dashboard.
2. Add them to `backend/.env` as `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Keep the API Secret in the backend only; never add it to `frontend/.env` or commit it.
3. Restart the development server. Product photos selected in the admin product form upload to the `product-images` folder. Cropped profile photos upload to `profile-images`. MongoDB stores the returned secure image URLs.

The API signs each upload for the authenticated user and requires an admin account for product uploads. If the Cloudinary values are missing, the upload endpoint reports that Cloudinary is not configured.

## Google sign-in setup

1. Create a **Web application** OAuth client on the [Google Cloud credentials page](https://console.cloud.google.com/apis/credentials). Add `http://localhost:5173` as an authorized JavaScript origin. Add your production origin before deployment.
2. Put the same client ID in `backend/.env` as `GOOGLE_CLIENT_ID` and `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`. The example files show the variable names. No client secret is used by this ID-token sign-in flow.
3. Restart the development command. The Google button appears on the login and registration pages.

Express verifies Google's ID token against the configured audience, then issues the app's normal JWT. It stores Google's stable `sub` identifier and rejects blocked accounts. Existing accounts can be linked through Google only when their email is already verified. See Google's [client ID setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) and [server-side token verification guide](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

For a production-style run, `npm start` builds React and then starts Express on port 5000. Express serves the React build from `frontend/dist`.

## Google sign-in setup

1. Create a **Web application** OAuth client in the [Google Cloud credentials page](https://console.cloud.google.com/apis/credentials). Add `http://localhost:5173` to **Authorized JavaScript origins** for local development. Add your deployed site origin before production.
2. Copy the resulting client ID into `backend/.env` as `GOOGLE_CLIENT_ID` and `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`. These two values must match. Copy the starter files `backend/.env.example` and `frontend/.env.example` if needed.
3. Restart the dev server with `npm run dev`. The Google sign-in button appears on login and registration. If no client ID is configured, the UI displays a setup hint.

The frontend sends Google's credential to `POST /api/auth/google`; Express verifies its signature, issuer, expiry, audience, and verified email before issuing a normal app JWT. The backend stores Google's stable `sub` identifier. A Google login may link to an existing account only when that account's email is already verified.

## Email OTP setup

OTP codes expire after 10 minutes. To deliver them to inboxes, add your email provider's SMTP settings to `backend/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-sender@gmail.com
SMTP_PASS=your-provider-app-password
SMTP_FROM=THREADS <your-sender@gmail.com>
```

For Gmail, use an App Password instead of your normal account password when your account supports it. See [Google's SMTP settings](https://support.google.com/mail/answer/7104828). For another email provider, use the provider's SMTP host, port, encryption, and app credential. Restart the backend after editing `.env`. If SMTP/webhook delivery is not configured, registration and reset requests return a configuration error instead of showing or logging an OTP. If delivery fails, the backend reports the provider error and removes the pending OTP so you can safely retry after fixing configuration.

Alternatively configure `OTP_WEBHOOK_URL` for a trusted mail webhook that accepts `POST {email, code, purpose}`. Never commit SMTP credentials or share your app password.

## Razorpay checkout

Cash on Delivery works without payment-provider credentials. To enable online checkout, copy test-mode values from the Razorpay Dashboard into `backend/.env` as `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`, then restart the backend. Keep secret values server-side. Enable automatic payment capture in the Razorpay Dashboard. For production, register `/api/webhooks/razorpay` with the same webhook secret and subscribe to `payment.captured`, `payment.failed`, and `refund.processed` events. The backend verifies the Checkout signature and captured payment against its stored Razorpay order before confirming the store order.

Order creation, stock reservation, cancellation/restoration, and return stock restoration use MongoDB transactions. This needs a replica set; standalone local MongoDB will reject transactional checkout/cancellation writes. Order/payment state changes are recorded in each order's history and shown in the order details panel.

To create or promote the initial admin, set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 8 characters in the command environment, then run `npm --prefix backend run seed:admin` from the project root. In PowerShell, for example:

```powershell
$env:ADMIN_EMAIL = "your-admin-email@example.com"
$env:ADMIN_PASSWORD = "your-unique-password"
npm --prefix backend run seed:admin
```

The seed command needs MongoDB running, stores the password as a bcrypt hash, and does not add public admin registration. It can also promote an existing account to admin. Sign in using the configured email and password, then open **ADMIN** in the store navigation. Admins can create customer accounts from the Customers page; those accounts are assigned only the customer role.

## API

- `POST /api/auth/register`, `/verify-registration`, `/resend-otp`, `/login`, `/forgot-password`, `/reset-password`
- `GET /api/auth/me`
- Authenticated profile and address routes under `/api/profile`
- Admin-only `GET /api/admin/users?page=1&limit=10&search=...` and `PATCH /api/admin/users/:id/block`
- Public catalog routes: `GET /api/catalog/categories`, `GET /api/catalog/products` (search, category, price range, sorting, pagination), and `GET /api/catalog/products/:id`
- Admin-only catalog routes under `/api/admin/catalog` for product and category search, pagination, create, edit, publish, block, and soft-delete actions
- Authenticated `/api/uploads/signature` for signed Cloudinary image uploads (admin-only for product images)
- Customer-only cart and wishlist routes under `/api/customer`; item quantities are validated against current stock and capped at 10
- Customer order routes under `/api/customer/orders` to place Cash on Delivery orders, start Razorpay payments, verify payment, and view order history; admin order listing and fulfillment updates are under `/api/admin/orders`
- Customers can request returns for delivered order items at `/api/customer/orders/:id/returns`; administrators review them under `/api/admin/returns`
- Admin inventory listing and stock adjustments are available under `/api/admin/inventory`

Passwords and OTPs are bcrypt hashed. Authentication uses signed JWTs. Admin user listing is newest-first with server-side pagination and search.

## Postman API collection

Import the User and Admin API requests from [`postman/THREADS Store API - User & Admin.postman_collection.json`](postman/THREADS%20Store%20API%20-%20User%20%26%20Admin.postman_collection.json). Choose either the [production environment](postman/THREADS%20-%20Production.postman_environment.json) or [local environment](postman/THREADS%20-%20Local.postman_environment.json); setup steps and request notes are in [`postman/README.md`](postman/README.md). Production requests can modify live store data, so use a dedicated test account and disposable records.

## Product and category module

After signing in as an administrator, use **Products** and **Categories** in the admin sidebar. Product photos are center-cropped square and resized in the browser before being uploaded directly to Cloudinary; the API stores their secure URLs with product records. Customers can search and filter from **Shop**; their cart and wishlist are stored on their account and require sign-in. Seed a few categories and published products from the admin screens before the customer listing will contain items.
