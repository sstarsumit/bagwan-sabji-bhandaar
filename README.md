# Bagwan Sabji Bhandaar — MERN + cinematic storefront

A full‑stack neighbourhood greengrocer: a React front end with a cinematic, scroll‑driven
hero and a MongoDB‑backed Express API for the catalog, stock and orders.

```
client  React 18 · Vite · Tailwind · Framer Motion · Lenis · GSAP (available)
server  Node · Express · Mongoose (MongoDB) · in‑memory fallback
```

## Run it

```bash
npm install
cp .env.example .env      # optional — see notes below
npm run dev               # API on :5000 + Vite on :5173 at the same time
```

Open <http://localhost:5173>.

Other scripts:

| script | what it does |
| --- | --- |
| `npm run dev` | Express API + Vite together (concurrently) |
| `npm run dev:api` | API only (`http://localhost:5000/api`) |
| `npm run dev:web` | Vite only |
| `npm run build` | production build to `dist/` |
| `npm run preview` | serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed` | load the catalog into MongoDB |

## MongoDB

The API is genuinely Mongoose‑based (`server/models/*`). If `MONGODB_URI` is unset or
unreachable it transparently falls back to an in‑memory repository with identical
behaviour, so the app runs with zero setup.

To use a real database:

```bash
# local
echo "MONGODB_URI=mongodb://127.0.0.1:27017/immerse_greens" >> .env
# or Atlas: mongodb+srv://user:pass@cluster/immerse_greens

npm run seed
npm run dev
```

`GET /api/health` reports which store is active.

## API

| method | route | notes |
| --- | --- | --- |
| `GET` | `/api/health` | status + active store |
| `GET` | `/api/products` | `?category=&q=&seasonal=&popular=` |
| `GET` | `/api/products/categories` | categories with live counts |
| `GET` | `/api/products/baskets` | weekly family baskets |
| `GET` | `/api/products/:id` | single product |
| `POST` | `/api/orders` | server‑priced, validates stock, decrements it |
| `GET` | `/api/orders` | recent orders |
| `GET` | `/api/orders/:reference` | order by reference |
| `GET` | `/api/settings` | public shop settings (delivery radius, fee, minimum order, payment options) |
| `GET` | `/api/orders/mine` | signed-in customer's orders |
| `GET` | `/api/orders/:reference/invoice.pdf` | invoice PDF for the customer's own order |
| `GET` | `/api/invoice/:reference?key=…` | signed invoice link (used in WhatsApp messages) |
| `PATCH` | `/api/admin/orders/:reference/status` | admin lifecycle (see below) |

Prices are never trusted from the client: `POST /api/orders` re‑reads every product,
recomputes lines and totals, rejects unknown products (`400`) and over‑orders (`409`),
then decrements stock. Quantities are validated per product (minimum, increment, maximum,
stock) and stored in base units: **grams** for weight products, **pieces** for piece products.

## The UI system

**Hero** (`src/components/CinematicHero.tsx`)

- Aurora mesh stage: three drifting blurred blobs, technical grid, film grain.
- Kinetic headline — per‑word mask reveal on a `clamp()` display scale.
- Pointer‑reactive 3D crate: spring‑damped `rotateX/rotateY`, pointer spotlight,
  orbiting produce chips, floating price/weight HUD.
- Magnetic primary CTA with a sheen sweep; scroll‑parallax on copy and stage.
- Infinite produce marquee, live "API status" pill, cart bubble.

**Story** (`StoryScene`) — a pinned 420vh section with four chapters
(harvest → weigh → pack → arrive), each fading through a scroll progress rail,
plus a skip control.

**Storefront** (`src/sections/ShopHome.tsx`) — glass nav, product cards with live
stock badges and quantity steppers, basket builder with an animated live‑crate panel,
weekly baskets, seasonal filter, guarantees, reviews, WhatsApp contact.

**State** — `src/store/cart.ts` is a tiny external store
(`useSyncExternalStore` + `localStorage`), so any component can read the cart without
a provider. `src/hooks/useProducts.ts` hydrates the catalog from the API and falls back
to the bundled catalog when offline.

**Motion budget** — transforms and opacity only, `will-change` on the moving layers,
and `prefers-reduced-motion` disables Lenis, parallax and the marquee while keeping the
whole shop usable.


## Accounts, addresses and order history

Customers can register and sign in from the hero or shop navigation.

| method | route | auth | notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | — | name, email, phone, password (scrypt-hashed) → `{ token, user }` |
| `POST` | `/api/auth/login` | — | email + password → `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | current profile |
| `PATCH` | `/api/auth/profile` | Bearer | update name and phone |
| `GET` | `/api/auth/addresses` | Bearer | saved addresses |
| `POST` | `/api/auth/addresses` | Bearer | add address (first one becomes default) |
| `PATCH` | `/api/auth/addresses/:id` | Bearer | edit, or mark as default |
| `DELETE` | `/api/auth/addresses/:id` | Bearer | remove; another becomes default |
| `GET` | `/api/auth/orders` | Bearer | this customer's purchase history |

- Passwords are hashed with `scrypt` and a per-user salt ([server/utils/password.js](server/utils/password.js)); the hash is never returned by the API.
- Sessions use HMAC-SHA256 signed tokens ([server/utils/token.js](server/utils/token.js)), sent as `Authorization: Bearer <token>` and stored in `localStorage` under `bsb.token`. Set `AUTH_SECRET` in `.env` for production.
- Orders placed while signed in are tagged with the user id, and `POST /api/orders` fills the delivery address from the customer's default address unless one is supplied.
- The client keeps the session in [src/store/auth.ts](src/store/auth.ts); [AccountPanel.tsx](src/components/AccountPanel.tsx) hosts the profile, address book and order history, and [AuthModal.tsx](src/components/AuthModal.tsx) handles sign-in / sign-up.
- Checkout requires sign-in so every order lands in history.

> The in-memory fallback (no `MONGODB_URI`) resets users and orders when the API restarts. Use MongoDB for persistent accounts.

## Quantity selectors

Every product has its own quantity rules in `server/data/catalog.js` and in the admin panel:

- `saleType: 'weight'` → quantity in grams, price is per kg. Presets are grams (for example 250 / 500 / 750 / 1000).
- `saleType: 'piece'` → quantity in pieces (or bunches when `unit: 'bunch'`), price is per piece.
- `presets`, `minQty`, `stepQty`, `maxQty`, `stockKg` / `stockQty` and `lowStockThreshold` are set per product.

The customer sees preset buttons, +/− buttons, a validated manual input, the live price and the
price per kg / piece. Shared helpers live in `src/lib/quantity.ts` and `server/lib/quantity.js`.
The cart is stored under `bagwan-sabji-bhandaar.cart.v2` in internal units.

## Admin panel

Open <http://localhost:5173/#/admin> (separate route, own login, no public admin registration).

```bash
# create another staff account (role: owner | inventory_manager | order_manager | delivery_manager)
npm run admin:create -- "Name" email@example.com password role
```

- Staff passwords use bcrypt. Admin sessions use JWT (8 hours) and are stored server-side in
  `AdminSession`, so logout ends the session immediately. Customer tokens are rejected by admin routes.
- Roles: **Super Admin / Owner** (everything), **Inventory Manager** (products, stock, prices, reports),
  **Order Manager** (orders, invoices, reports), **Delivery Manager** (view orders, deliveries).
- Modules: dashboard, orders (search, filter, live new-order alert with sound/mute, status flow
  `NEW → ACCEPTED → PACKING → READY → OUT_FOR_DELIVERY → DELIVERED`, cancel/reject with reason and
  stock return, assign delivery person, payment status, invoice preview/print/PDF/WhatsApp),
  daily prices (single, bulk %, scheduled, history, restore), products & stock (CRUD, quantity rules,
  image upload, stock history), deliveries, reports (CSV export), settings.
- The panel is built mobile-first so it works on an Android phone.
- Admin API requires MongoDB; without it the admin login returns 503 while the shop keeps working.

### WhatsApp Cloud API

Add these to `.env` and restart the API:

```
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_ACCESS_TOKEN=...
SHOP_OWNER_WHATSAPP=917610949115
APP_URL=https://your-shop-domain.com
```

Orders are created even when WhatsApp is not configured. Each notification is logged in
`NotificationLog`; when WhatsApp is not configured the log says `skipped` (never `sent`).
Owner alerts, customer status updates (accepted, out for delivery, delivered, cancelled, rejected)
and invoice links are sent through `server/services/whatsapp.js`. Failed messages can be retried
from **Settings → Notification log**.

## Structure

```
server/
  index.js              Express app
  config/db.js          Mongoose connection with a fast, non-blocking timeout
  models/               Vegetable, Order
  repositories/         Mongo-backed / in-memory stores behind one interface
  routes/               /api/auth, /api/products, /api/orders
  utils/                scrypt password hashing, signed tokens
  middleware/auth.js    optionalAuth / requireAuth
  data/catalog.js       seed source for both stores
src/
  components/           CinematicHero, StoryScene, ProductCard, CartDrawer, AuthModal, AccountPanel, Reveal
  sections/ShopHome.tsx
  hooks/useProducts.ts  API hydration + fallback
  lib/api.ts            typed fetch client
  store/cart.ts         cart store
  store/auth.ts         session + profile store
  data/veggies.ts       offline catalog + types
```
