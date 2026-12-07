# Frontend source map

## App flow and shared behavior

- `App.jsx` owns shared state, API requests, authentication guards, and connects pages to their actions. UI pages are imported from the folders below.
- `main.jsx` starts React and loads the shared and feature stylesheets.
- `utils/session.js` reads the saved login session and initial route.
- `validation/authSchemas.js` contains Zod validation rules and helpers.

## Pages

- `auth/AuthPages.jsx` selects the correct authentication screen.
- `auth/LoginPage.jsx` contains only the login UI.
- `auth/RegisterPage.jsx` contains only the account registration UI.
- `auth/ForgotPasswordPage.jsx` contains only the forgot-password UI.
- `auth/VerificationPage.jsx` contains only the OTP verification and reset-password UI.
- `profile/ProfilePage.jsx` contains the account page shell and tab navigation.
- `profile/ProfileDetailsTab.jsx`, `AddressManagementTab.jsx`, `AccountSecurityTab.jsx`, and `EmailVerificationTab.jsx` contain their matching profile tab UIs.
- `profile/useProfileImageCrop.js` contains the profile-photo crop behavior.
- `storefront/Home.jsx` contains the store home page.
- `storefront/StoreCatalog.jsx` coordinates store data and selects a screen.
- `storefront/ShopPage.jsx`, `ProductDetailPage.jsx`, `CartPage.jsx`, and `WishlistPage.jsx` each contain one storefront screen.
- `storefront/ProductCard.jsx` contains the reusable product card UI.
- `admin/AdminPage.jsx` contains the admin shell only.
- `admin/AdminSidebar.jsx` contains the side menu UI.
- `admin/CustomerDirectory.jsx` contains the customer-management UI.
- `admin/CategoryManagement.jsx` contains category search, pagination, add, edit, and archive.
- `admin/ProductManagement.jsx` contains product listing and the product editor.
- `admin/SidebarIcon.jsx` contains icons used in the admin menu.

## Shared UI

- `components/FormFields.jsx` contains reusable text and password inputs.
- `components/SiteChrome.jsx` contains the customer/admin headers and storefront footer.
- `components/AppDialogs.jsx` contains profile photo cropping and block confirmation dialogs.

## Styles

- `styles.css` contains shared layout and authentication/profile styles.
- `storefront/catalog.css` styles storefront catalog, product, cart, and wishlist screens.
- `admin/catalog.css` styles catalog and admin catalog screens.

Pages receive data and action callbacks from `App.jsx` through props. Keep page markup in its page file and shared state or API behavior in `App.jsx`.
