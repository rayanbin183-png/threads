# THREADS Postman API collection

## Import
1. In Postman, import the collection JSON and either environment JSON.
2. Select the environment from Postman's environment selector.
3. Fill in the test user/admin credentials. Keep passwords and tokens private.

The Production environment points to the live website. The Local environment expects the backend at `http://localhost:5000`.

## Authentication
- Send **Authentication → User login** to save `userToken`.
- Send **Admin Side → Admin login** to save `adminToken`.
- Verification OTP can be entered in `otpCode`. Successful registration verification also saves the returned token.
- User Side and Admin Side folders automatically use their matching bearer token.

## IDs and workflows
- Public product listing can be used to get a `productId`.
- Account/cart/order requests capture IDs when possible. Otherwise copy an ID from a response into the matching environment variable.
- To place an order, first add an in-stock cart item and create/select a saved address. The request needs `addressId` and an `Idempotency-Key`.
- Coupon requests need an active coupon code. The Admin coupon request generates a future `couponExpiry` value.
- For invoice PDFs, choose Postman's **Send and Download** option.

## Live data
POST, PATCH, and DELETE requests can create records, adjust stock, block customers, or change orders when Production is selected. Use a dedicated test account and disposable records; use Local while developing.

