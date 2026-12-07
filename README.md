# FATIMA ZOHRA BEAUTY STORE — Cute Pink Admin Plus

Arabic RTL beauty store with product catalog, search and category filters, shopping cart, customer orders, makeup training registrations, WhatsApp contact, Facebook, Instagram, email and map links.

## Run locally
1. Extract the ZIP.
2. Open PowerShell in the folder containing `package.json`.
3. Run:

```powershell
npm install
npm start
```

4. Open `http://localhost:3000`.

## Admin dashboard
Open `http://localhost:3000/admin.html`.

Default local credentials (change before deployment):
- Username: `admin`
- Password: `ChangeMe123!`

The dashboard includes completed-order revenue, estimated product cost, logged expenses, estimated net profit, pending orders, low-stock alerts, product editing/visibility, stock control, expense records, courses and registration requests.

**Accounting note:** revenue is counted only for orders marked `مكتمل`. Add each product's purchase cost and record store expenses to calculate an estimated net profit. Course registration requests are not treated as paid income automatically.

Before publishing, copy `.env.example` to `.env` and set a unique `SESSION_SECRET` (at least 32 characters), `ADMIN_USERNAME`, and strong `ADMIN_PASSWORD`. Production startup now refuses the default admin password.

Store data is saved in `data/store.json`.

V7: responsive logo alignment, motion/reveal effects, product sorting, expanded search (SKU/barcode), FAQ section and back-to-top control. V6 barcode scanner workflow retained.

## V8 improvements
- Original logo keeps its native aspect ratio in the storefront, admin header, and footer.
- Cute Pink & White refinements, responsive header language selector, and motion-friendly layout.
- Customer favorites saved in the browser, product ratings/reviews, and order tracking by order number + phone.
- Two demo coupon codes: `PINK10` (10%) and `WELCOME5` (5%).
- Existing admin tools retained: product/stock management, orders/status changes, expenses/profit estimates, courses, and registrations.

## Important setup notes
- Favorites are saved on the same browser/device. This version does not yet provide registered customer accounts or cross-device sync.
- French/English switching currently translates the main navigation/section labels; product and admin content remains as entered by the store manager.
- Coupon codes are currently fixed demo codes in the server. Change them in `server.js` before public launch if needed.
- Reviews are public and currently do not require a verified purchase; moderate them before relying on them commercially.
- Before deployment, set unique admin credentials and a long random `SESSION_SECRET` in `.env`.


## V8.1 brand artwork update
- Replaced the logo asset with the emblem and BENABDESSSELEM FATIMA ZOHRA wordmark cropped from the newly supplied official banner.
- Replaced the hero brand artwork with the full supplied banner; image fit is set to contain to avoid cropping.

## V8.2 maintenance release

### Confirmed fixes
- Fixed order tracking phone normalization so spaces and Algerian international/local formats match consistently.
- Order creation now combines duplicate product lines before checking stock, validates quantities, and prevents overselling through repeated cart entries.
- Order IDs avoid same-millisecond collisions.
- Course registrations are accepted only for currently active courses.
- Order status and registration status updates are validated on the server.
- Customer-facing cart quantity controls respect current stock; unavailable products cannot be added.
- Store loading now shows a friendly error instead of silently leaving an empty page.
- Product categories are generated from the actual catalogue, so newly added categories are filterable.
- Admin product editing now includes description, image, SKU and supplier fields.

### Added features
- Admin review moderation (view and remove customer reviews).
- Registration follow-up statuses (new, contacted, confirmed, cancelled).
- Export orders as CSV and download a JSON backup from the admin dashboard.
- Low-stock and out-of-stock labels on product cards.
- Improved admin API error feedback and basic security response headers.

### Deployment reminders
- Run `npm install`, then `npm start`.
- Change the default admin username/password and set a long random `SESSION_SECRET` in `.env` before publishing.
- Use HTTPS in production. Browser camera barcode scanning requires HTTPS or localhost and browser support.
- This release was checked with JavaScript syntax validation and archive/data integrity checks. A full live server test could not be completed in this environment because dependency installation did not finish.


## V8.6 stability and coupon release

- Shopping cart contents and applied coupon code are saved in the same browser using local storage and restored after refresh/reopening. The cart is reconciled against current product availability and stock when the store loads.
- Favorites continue to persist in the same browser. Browser-local data does not automatically sync between devices or different browsers.
- Coupon management is available in Admin → الكوبونات. Create percentage or fixed-amount discounts, set a minimum order, maximum discount, usage limit, expiry date, and enable/disable or edit/delete codes.
- Coupon eligibility and discount amounts are recalculated and enforced by the server at checkout; usage counts increment only when an order is successfully created.
- Existing PINK10 and WELCOME5 codes are migrated as editable active coupons.
- Store JSON writes now use a temporary file followed by rename to reduce the risk of partially written data files.

### Verification
JavaScript syntax checks passed for `server.js`, `public/app.js`, and `public/admin.js`; the store JSON parses successfully and archive assets are checked before packaging. A full HTTP/browser integration test could not be run in this environment because `npm install` did not complete within the available time.

- Production startup now refuses missing/short session secrets and the default admin password, reducing the risk of publishing the demo credentials.
- If an existing `data/store.json` is retained during an update and has no coupon field, the server automatically initializes the two original demo coupons without replacing existing products/orders. Back up `data/store.json` before updating.


## V8.8 — Automatic order tracking
- Replaced manual order ID + phone lookup UI with an automatic order history section under “تتبّع طلبك”.
- Each browser creates a random customer key; the server stores only its SHA-256 hash with each new order.
- Customers can see their own orders, item details, totals, discounts, dates, and current statuses without entering a code or phone number.
- Order history is private to the same browser/device. Clearing browser data or switching devices removes access to this local key. Older orders created before V8.8 are not automatically linked.


## V8.9 — Cute animations and visual effects
- Added gentle scroll-reveal animations for sections, products, courses, order cards, and dynamic content.
- Added a subtle pink/lilac dotted background and floating hearts/sparkles.
- Added small click sparkles and button ripple feedback.
- Enhanced hover transitions, hero artwork motion, sticky header shadow, and order-status breathing effect.
- Respects the device's reduced-motion accessibility preference.
- Updated asset query versions to avoid stale browser cache.


## Enzonic Deploy (GitHub root layout)

Upload the CONTENTS of this ZIP directly to the top level of the GitHub repository.
Do not upload the ZIP itself and do not keep an extra enclosing project folder.

The repository root must show:
- `package.json`
- `server.js`
- `data/`
- `public/`

Enzonic Build settings:
- Runtime: Node.js 22.x
- Root directory: leave empty / repository root (if the dashboard requires a value, use the repository-root option rather than a nested folder)
- Install command: `npm install`
- Build command: leave empty
- Output directory: leave empty
- Start command: `npm start`

Set these environment variables in Enzonic before deployment:
- `NODE_ENV=production`
- `SESSION_SECRET` = a new random secret of at least 32 characters
- `ADMIN_USERNAME` = your private admin username
- `ADMIN_PASSWORD` = a unique strong password (not `ChangeMe123!`)
- `STORE_PHONE=0797992393` (optional)

Never upload `.env` or real customer data to a public repository. Keep the repository Private.
The store database is `data/store.json`. Confirm Enzonic provides persistent writable storage for this file before accepting real orders; otherwise configure a persistent volume or external database. Back up this file regularly.
