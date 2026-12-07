# Backend structure

This folder is the Node.js and Express API. It does not contain React UI code.

- `server.js` starts Express, loads middleware, and registers API routes.
- `config/` contains MongoDB and email configuration.
- `models/` contains Mongoose schemas that MongoDB uses: `User`, `Product`, `Category`, and `Otp`.
- `controllers/` contains route business logic that is shared by related routes.
- `routes/` maps API URLs to a controller or Express handler.
- `middleware/` contains authentication and authorization middleware.
- `scripts/` contains one-time tasks such as creating the admin account.

Run the API from this folder with:

```bash
npm run dev
```

The API runs on port `5000`. React calls it through URLs beginning with `/api`.
