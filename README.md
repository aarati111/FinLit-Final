# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.



# FinLit – Financial Literacy Bookstore

React (Vite) frontend · Node.js + Express API · MySQL database

```
FinLit-Final/
├── src/                 React app (pages, components, contexts, api/ = Axios layer)
├── backend/
│   ├── src/             Express API (routes, controllers, services, middleware)
│   ├── database/        schema.sql, sample-data.sql
│   ├── scripts/         setup-db.js, seed-admin.js, seed-demo.js
│   ├── tests/           API integration tests
│   └── .env.example     copy to .env
└── tests/               full-stack UI test
```

## 1. Requirements
* Node.js 18.18 or newer (20/22 recommended)
* MySQL 8.0 or newer, running locally (MySQL Server + Workbench, XAMPP's MariaDB 10.5+ also works)
* VS Code

## 2. First-time setup (in the VS Code terminal)

```bash
# 1. install both the frontend and backend packages
npm run setup

# 2. create the backend settings file
#    Windows (PowerShell):  Copy-Item backend\.env.example backend\.env
#    macOS / Linux:         cp backend/.env.example backend/.env
```

Open `backend/.env` and fill in:

| Setting | What to put |
|---|---|
| `DB_USER`, `DB_PASSWORD` | your MySQL login (needs permission to create a database) |
| `JWT_SECRET` | a long random string. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the administrator login you want (password: 10+ characters, letters and numbers) |
| `MERCHANT_NAME`, `MERCHANT_QR_IMAGE` | your shop name, and optionally your real merchant QR image (see *QR payments*) |

The server refuses to start without a strong `JWT_SECRET`. `.env` is git-ignored and must never be shared.

```bash
# 3. create the database, tables, sample books and the admin account
npm --prefix backend run db:setup
```

Optional: `npm --prefix backend run db:demo` adds three demo customers (password `Demo@12345`), orders in every state and a few complaints so the dashboards have data. **Do not use demo data on a real shop.**

Prefer SQL tools? Open `backend/database/schema.sql` and then `sample-data.sql` in MySQL Workbench and run them, then run `npm --prefix backend run db:admin` for the admin account.

## 3. Run it

**One command:**
```bash
npm run dev:all
```
**Or two terminals** (Terminal → New Terminal, then split):
```bash
npm run dev:server     # API  → http://localhost:5000
npm run dev            # Web  → http://localhost:5173
```
Open **http://localhost:5173**. In development Vite forwards `/api` to port 5000, so there is nothing else to configure.

| Who | Where | Login |
|---|---|---|
| Customer | `/register` then `/login` | the account you register |
| Administrator | `/admin/login` | `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` |

## 4. How the main flows work

1. **Register / log in** – passwords are hashed with bcrypt; a signed JWT is returned. The token is held in `sessionStorage` (or `localStorage` when *Remember me* is ticked). Logout revokes the token on the server. 5 wrong passwords lock the account for 15 minutes.
2. **Cart** – stored in MySQL per customer. Prices and totals are always calculated by the server (delivery Rs.100 under Rs.1000, free above). Sold-out items are removed and quantities capped automatically.
3. **Checkout** – one database transaction locks the books, re-checks stock, creates the order, reduces stock, creates a **Pending** payment with a unique reference, and empties the cart. Two customers cannot buy the last copy.
4. **QR payment** – the customer pays, then sends the transaction ID. This keeps the payment **Pending**.
5. **Verification (admin → Payments)** – the admin checks the bank/wallet statement, enters the transaction ID and the amount received (must equal the amount due) and confirms. Only this action sets **Paid** and issues the receipt. *Reject* marks it **Failed**, cancels the order and returns the stock.
6. **Delivery** – the admin moves the order *Processing → Shipped → Out for Delivery → Delivered* (admin → Orders). Orders cannot ship before payment is verified and the status cannot go backwards. Customers follow progress on *Track Order*.
7. **Receipt** – built from the stored order and payment; official (with a receipt number) only after verification.
8. **Grievances** – customers submit and view their own; admins reply and change status (admin → Grievances).

## 5. QR payments – important
FinLit does **not** connect to a payment gateway, so no payment can confirm itself. By default the page shows a generated QR that contains the order's merchant, reference and amount, which a banking app cannot pay. For a real shop, put **your own merchant QR image** in `public/images/` (e.g. `merchant-qr.png`) and set `MERCHANT_QR_IMAGE=/images/merchant-qr.png` in `backend/.env`. Customers then scan your real QR, and you verify each payment by hand against your statement.

## 6. Tests
```bash
npm --prefix backend test    # 18 API tests: auth, roles, cart, checkout, stock race, payments, delivery, reports...
npm run test:ui              # 17-step full-stack journey: React pages ↔ API ↔ MySQL
```
Both use throw-away databases (`finlit_test`, `finlit_e2e`) and never touch `finlit_db`. They need MySQL running and the DB login in `backend/.env`.

## 7. Main API routes (all under `/api`)

| Area | Routes |
|---|---|
| Auth | `POST /auth/register` · `/auth/login` · `/auth/admin/login` · `/auth/logout` · `GET /auth/me` |
| Books | `GET /books[?search=&category=]` · `GET /books/:id` · admin: `POST/PUT/DELETE /books` |
| Cart (customer) | `GET /cart` · `POST /cart/items` · `PUT/DELETE /cart/items/:bookId` · `POST /cart/buy-now` · `POST /cart/validate` |
| Orders (customer) | `POST /orders` · `GET /orders` · `GET /orders/:id` · `POST /orders/:id/cancel` · `GET /orders/:id/receipt` · `GET/POST /orders/:id/payment` |
| Grievances (customer) | `POST /grievances` · `GET /grievances` |
| Admin | `GET /admin/dashboard` · `/admin/orders` · `PATCH /admin/orders/:id/status` · `/admin/payments` · `POST /admin/payments/:ref/verify|reject` · `/admin/customers` · `/admin/grievances` · `PATCH /admin/grievances/:id` · `/admin/reports/{overview,sales,payments,customers,inventory,grievances}` |

## 8. Security notes
Helmet headers, CORS limited to `CLIENT_ORIGIN`, rate limiting (stricter on login/register and money actions), validated input (zod), parameterised SQL, role checks on every route (the role is read from the database, not the token), no secrets in the repository. Before going live: use HTTPS, set `NODE_ENV=production`, use a MySQL user limited to the `finlit_db` database, set `CLIENT_ORIGIN` to your real site, and never run `db:demo` or `db:reset`.

## 9. Troubleshooting
* **"Could not connect to the FinLit database"** – MySQL not running, or wrong `DB_*` values / not yet run `db:setup`.
* **"JWT_SECRET is missing"** – fill it in `backend/.env`.
* **Page shows "Cannot reach the server"** – the API is not running (`npm run dev:server`).
* **`ER_NOT_SUPPORTED_AUTH_MODE`** – use a MySQL 8 user with `mysql_native_password` or `caching_sha2_password` (the `mysql2` driver supports both).
* **Port in use** – change `PORT` in `backend/.env` and the proxy target in `vite.config.js`.
