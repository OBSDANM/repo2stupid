# Cubesandseas — replit.md

## Overview

Cubesandseas is a full-stack e-commerce marketplace platform built for the Philippine market. It features a pure-black glassmorphism aesthetic with animated wavy SVG line backgrounds and supports multiple vendors, a wallet-based payment system (PHP currency), VIP subscriptions, product reviews, order tracking, disputes, and both admin and vendor management panels.

Key capabilities:
- **Multi-vendor marketplace**: Vendors manage their own products, orders, and inventory; vendor badge shown on product cards
- **Wallet-only payments**: No external payment gateway; wallet-only system; purchases deduct from user wallet
- **QR Deposit system**: Users who lack balance at checkout see a QR code popup (GCash/Maya), upload a payment screenshot (base64), which admin reviews at `/admin/deposits` and confirms to credit the wallet
- **Become a Vendor flow**: Multi-step application — user fills shop details + max price → QR modal shows (GCash/Maya) → uploads screenshot (base64) → creates `vendorApplication` (pending) → admin reviews at `/admin/vendor-applications` → on approve, vendor account is created. Pending/rejected status shown to applicant on return visits.
- **Vendor profile editing**: Vendors can edit shop name, description, logo URL, and username at `/vendor/profile`
- **Public vendor pages**: Each vendor has a public shop page at `/vendors/:id` showing shop info and active products
- **Review gating**: Only buyers with a `delivered` order containing that product can review; one review per product; paginated 5 per page
- **VIP revoke**: Admin can revoke VIP from users with a "Revoke" button on the Users admin page
- **Hard vendor delete**: Admin can permanently delete a vendor (deactivates their products, reverts user role to "user") via `/admin/vendors` 
- **Admin username editing**: Admin can change any user's username via the user icon button in Users admin page
- **Enhanced admin dashboard**: Now includes Pending Vendor Apps, Pending Withdrawals, Pending Deposits, Pending Orders counts as clickable cards; plus Vendor Pending Balance and Total Vendor Wallet stats
- **Dual vendor balance**: Vendors have a `pendingBalance` (from un-confirmed orders) and `walletBalance` (available to withdraw). When order is placed, vendor's `pendingBalance` is credited. When buyer confirms delivery (or 2 days after shipping auto-confirms), funds move to `walletBalance`
- **Buyer delivery confirmation**: Buyers see "Confirm Delivery" button on shipped orders in their dashboard. Auto-confirms after 2 days (background job every 5 minutes)
- **GCash/Maya withdrawals**: Vendors submit withdrawal requests specifying method (GCash or Maya) and mobile number. Admin marks as "Sent" (deducts wallet) → then "Completed". Or can reject. One pending request at a time.
- **Vendor deactivation**: Deactivating a vendor also sets all their products to inactive
- **Admin panel**: Full control over users, vendors (deactivate+product removal), products, categories, orders, disputes, VIP grants, featured listings, all transactions, withdrawals, deposits, and vendor-admin chat
- **Vendor panel**: Vendors manage products (with maxProductPrice cap), orders (per-order buyer chat), disputes, featured purchases, withdrawals (GCash/Maya), and admin chat
- **VIP subscriptions**: Tiered plans — monthly (₱299), quarterly (₱799), annual (₱2,999); 5% discount on all orders; crown badge in navbar
- **Featured listings**: Vendors pay to feature products for 1 day (₱99), 3 days (₱249), or 6 days (₱449). Admin can grant lifetime free featuring.
- **Checkout flow**: Shipping address, shipping method (dynamically loaded from `GET /api/shipping-methods`, defaults to standard ₱150/express ₱300), 5% VIP discount, wallet deduction; QR top-up modal when balance insufficient
- **Dynamic shipping methods**: Admin manages shipping methods (name, description, fee) via Site Config page. Stored as JSON in `siteConfig.shippingMethods`. Fees in PHP pesos in admin form, stored as cents in DB. Checkout and server-side order creation both read live DB values.
- **Dispute system with threaded chat**: Users submit disputes; admin/vendor/buyer all have threaded messaging. Chat locks when resolved/closed.
- **Order-level chat**: Buyers chat with vendors per order. Chat hidden after delivery.
- **Transaction history**: Admin sees full audit log of all wallet movements platform-wide; Vendors have their own transaction ledger at `/vendor/transactions` — searchable and filterable by type with credit/debit summary cards.
- **Order ping sound**: New orders trigger an audio ping in both admin and vendor panels (Web Audio API synthesized tone); mute toggle button at the bottom of each panel sidebar persists preference in localStorage.
- **Toast on bottom for mobile**: Notification toasts always appear at the bottom of the screen on all devices to avoid blocking the sidebar navigation on mobile.
- **Editable site tagline**: The tagline shown in the site header is managed via Admin → Site Config (currently set to the marketplace's brand copy).
- **Featured carousel**: Homepage shows active featured products in an embla-carousel (auto-advance, looping)
- **Admin-configurable home sections**: Admin can create custom carousel sections at `/admin/home-sections` that appear on the homepage below "The Collection". Each section has a title, source type (all products or vendor-specific), default cols/rows/speed, and visibility toggle. Vendor sections show clickable vendor name with badge that opens the VendorModal popup. Users can adjust cols/rows per section (localStorage-persisted per section ID).
- **ETA tracking**: Orders display estimated delivery date; color-coded orange if overdue, green if delivered.
- **Draggable category ordering**: Admin can drag-and-drop categories; persisted to `sortOrder`
- **Currency**: PHP — stored as integer cents in the database, displayed divided by 100
- **GCash/Maya deposit system**: Users top up wallet via GCash/Maya from Dashboard → QR modal shows method selector + QR code (uploaded by admin) + account number + amount + reference number + screenshot upload. Admin and Exchanger role can process/approve. Stores `method`, `referenceNumber`, `screenshotData`, `screenshotMime` in `deposit_requests`.
- **Exchanger role**: New user role (`exchanger`) that can process deposit requests via `/exchanger` panel page. Navbar shows "Exchanger Panel" link for this role.
- **User Profile page**: Regular users can change their username and password at `/profile`. Link shown in Navbar dropdown for `user` role.
- **Home page overhaul**: 2-column Embla carousel for The Collection section with navigation buttons; dynamic collection label from siteConfig; "Our Members" section showing non-vendor/admin users with VIP crowns; hover uses border glow instead of scale.
- **Dispute button eligibility**: Button grayed out unless user has a shipped order 7+ days old without delivery confirmation.
- **Admin Site Config — Payment QR**: Admin can upload GCash and Maya QR code images + account numbers via Site Config page. These appear in the Dashboard top-up modal.

---

## User Preferences

Preferred communication style: Simple, everyday language.

---

## System Architecture

### Frontend (React SPA)

- **Framework**: React 18 with TypeScript, bundled via Vite
- **Routing**: `wouter` (lightweight client-side router)
- **State management**:
  - Server state: TanStack Query (React Query) for all API data fetching, caching, and mutations
  - Cart state: Zustand with `persist` middleware (localStorage-backed cart)
- **UI components**: shadcn/ui (Radix UI primitives + Tailwind CSS), "new-york" style variant
- **Styling**: Tailwind CSS with custom dark monochrome theme (CSS variables), custom fonts (Manrope, Sora)
- **Icons**: lucide-react
- **Charts**: Recharts (used in admin dashboard)
- **Forms**: react-hook-form with Zod resolvers

**Page structure:**
- Public: Home, Shop, ProductDetail, Login, Register
- User: Cart, Checkout, Dashboard (orders+chat, wallet history, disputes+threaded chat, VIP)
- Admin: Dashboard, Products (draggable categories), Users, Orders, Vendors, Disputes, Featured, Transactions, VendorChat, Withdrawals
- Vendor: Dashboard, Products (with delete), Orders (shipping address copy, chat hidden when delivered), Disputes, Featured, Withdrawals, Chat (with admin)

**Layouts:**
- `Layout` (public/user pages): Navbar + Footer wrapper
- `AdminLayout`: Sticky sidebar + role guard (admin only)
- `VendorLayout`: Sticky sidebar + role guard (vendor or admin)

### Backend (Express + Node.js)

- **Runtime**: Node.js with TypeScript (via `tsx` in dev, esbuild bundle for production)
- **Framework**: Express 5
- **Authentication**: Passport.js with `passport-local` strategy; cookie-based sessions using `express-session`
- **Session store**: PostgreSQL-backed via `connect-pg-simple`
- **Password hashing**: Node.js `crypto.scrypt` with random salt
- **API style**: REST, all routes prefixed with `/api/`
- **Route definitions**: Centralized in `shared/routes.ts` using Zod schemas for both input validation and response typing — shared between frontend and backend
- **Authorization middleware**: `requireAuth`, `requireAdmin`, `requireVendor` middleware functions
- **First-user bootstrap**: The first registered user is automatically assigned the `admin` role

**Key API groups:**
- `/api/auth/*` — login, register, me, logout
- `/api/products/*` — list, get by slug
- `/api/categories/*` — list
- `/api/vendors/*` — list, get by id
- `/api/orders/*` — create (wallet deducted on creation), my orders, per-order messages (chat)
- `/api/disputes/*` — create, list mine, per-dispute messages (threaded chat)
- `/api/wallet/history` — transaction history
- `/api/vip/*` — subscribe
- `/api/featured` — get active featured product IDs (public)
- `/api/orders/:id/confirm-delivery` — buyer confirms receipt; moves vendor pending→available
- `/api/deposits` (POST/GET), `/api/deposits/me` (GET) — user submits and views deposit requests
- `/api/become-vendor` (POST) — user pays bond, upgrades to vendor role
- `/api/admin/deposits/:id/process` — admin confirms or declines deposit screenshot
- `/api/admin/*` — full admin CRUD (users/delete, wallet, products, categories, vendors/deactivate, orders, disputes, VIP grants, transactions, featured listings, withdrawals, deposits, vendor-admin chat)
- `/api/vendor/*` — vendor-scoped products (maxProductPrice enforced), orders, disputes, featured purchase, withdrawals (GCash/Maya), admin chat

### Data Layer

- **ORM**: Drizzle ORM (PostgreSQL dialect)
- **Database**: PostgreSQL (connection via `DATABASE_URL` env var using `pg` Pool)
- **Schema location**: `shared/schema.ts` — shared between server and client type imports
- **Migrations**: Drizzle Kit (`drizzle-kit push` for schema sync, output to `./migrations/`)

**Core database tables:**
| Table | Purpose |
|---|---|
| `users` | All users; roles: `user`, `admin`, `vendor`; wallet balance (integer cents); VIP status |
| `vendors` | Vendor profiles linked to users; `walletBalance` (available), `pendingBalance` (awaiting confirmation), `maxProductPrice` (vendor bond cap) |
| `products` | Products linked to category and vendor; price in cents; stock count; featured flag |
| `categories` | Product categories with slugs and sort order |
| `orders` | Orders with shipping info, status, total amounts; `buyerConfirmedAt` for delivery confirmation |
| `order_items` | Line items per order; `vendorPaid` flag tracks if pending→available released |
| `wallet_transactions` | Full audit log of wallet credits/debits |
| `reviews` | Product reviews with rating and comment |
| `disputes` | User-submitted disputes linked to orders |
| `dispute_messages` | Threaded chat messages per dispute (buyer/vendor/admin) |
| `order_messages` | Per-order chat between buyer and vendor |
| `featured_listings` | Featured product slots (vendor-purchased or admin-granted lifetime) |
| `vendor_admin_messages` | Direct chat messages between vendors and admin |
| `vip_subscriptions` | VIP plan purchase records |
| `withdrawal_requests` | Vendor payout requests; `method` (gcash/maya), `phoneNumber`, statuses: pending→sent→completed or rejected |
| `deposit_requests` | User wallet top-up requests via QR; `screenshotData` (base64), statuses: pending→confirmed or declined |

### Shared Module (`shared/`)

- `schema.ts`: Drizzle table definitions + Drizzle-Zod insert schemas + TypeScript type exports
- `routes.ts`: Typed API route manifest with Zod input/response schemas and `buildUrl` helper — the single source of truth for API contract

### Build System

- **Dev**: `tsx server/index.ts` runs everything; Vite middleware serves the React app with HMR
- **Production**: Custom `script/build.ts` runs Vite build for client + esbuild bundle for server into `dist/`
- **Client output**: `dist/public/`
- **Server output**: `dist/index.cjs`

### Currency Handling

All monetary values are stored as **integer cents** (e.g., ₱150.00 = `15000`). The `formatPHP()` utility in `client/src/lib/utils.ts` divides by 100 for display.

---

## External Dependencies

### Runtime Services
- **PostgreSQL**: Primary database. Required via `DATABASE_URL` environment variable. Session table auto-created by `connect-pg-simple`.
- **`SESSION_SECRET`**: Environment variable for express-session signing (falls back to hardcoded default in dev — must be set in production).

### Key NPM Dependencies
| Package | Role |
|---|---|
| `drizzle-orm` + `drizzle-kit` | ORM and schema migration tooling |
| `drizzle-zod` | Auto-generates Zod schemas from Drizzle table definitions |
| `passport` + `passport-local` | Authentication strategy |
| `express-session` + `connect-pg-simple` | Session management backed by PostgreSQL |
| `zustand` | Client-side cart state with localStorage persistence |
| `@tanstack/react-query` | Server state management / data fetching |
| `wouter` | Lightweight React router |
| `recharts` | Admin dashboard charts |
| `date-fns` | Date formatting utilities |
| `zod` | Schema validation (shared across client + server) |
| `@radix-ui/*` | Headless UI primitives (via shadcn/ui) |
| `lucide-react` | Icon library |
| `tailwind-merge` + `clsx` | Conditional className utilities |
| `nanoid` | Random ID generation |
| `multer` | File upload handling (server-side, for product images) |

### Replit-Specific Plugins (Dev Only)
- `@replit/vite-plugin-runtime-error-modal` — overlay for runtime errors
- `@replit/vite-plugin-cartographer` — Replit dev tool
- `@replit/vite-plugin-dev-banner` — Replit dev banner

### Not Currently Active (Listed in Build Allowlist)
- `openai`, `@google/generative-ai` — AI integrations (bundled but may not be wired up)
- `nodemailer` — Email (bundled but may not be wired up)
- `stripe` — Payment gateway (bundled but **not used** — wallet system replaces it)
- `jsonwebtoken` — JWT (session-based auth is used instead)
- `ws` — WebSockets (bundled; chat feature may be planned)
- `xlsx` — Excel export (admin reporting)