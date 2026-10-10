# SecondLife

E-commerce platform for rebuilt, refurbished and upcycled electronics.

> **Status:** backend API, customer storefront (`frontend/`) and admin panel (`admin-panel/`) are implemented and tested together. Payments are **sandbox only**. See [Not implemented yet](#not-implemented-yet).

## What exists today

| Area | State |
|---|---|
| PostgreSQL schema + migrations + seed | Done (`database/`) |
| Auth (register, login, roles `customer` / `admin` / `super_admin`) | Done. bcrypt (cost 12), JWT, role re-checked from the DB on every request |
| Products, categories, search/filter/sort/pagination | Done |
| Server-side cart, addresses | Done |
| Checkout / orders (transactional, stock-safe), cancel + restock + refund | Done |
| Payment abstraction | Done. Only a **sandbox** provider exists; it moves no money |
| Reviews (verified purchase), moderation | Done |
| Support tickets + admin replies | Done |
| Admin: stats, customers, orders, payments, audit log, health | Done |
| Redis | Optional cache for categories + health probe |
| Customer storefront (`frontend/`, Next.js 14, port 3000) | Done: catalog, product pages, cart, checkout, account, orders, reviews, support |
| Admin panel (`admin-panel/`, Next.js 14, port 3001) | Done: dashboard, products, categories, orders, customers, payments, reviews, support, health + audit log |
| Docker Compose (Postgres, Redis, API) | Written; **not run** (no Docker in the build environment) |
| Tests | 8 unit + 13 API end-to-end tests (backend) and 66 end-to-end checks through both Next.js apps; all pass against real Postgres |

## Architecture

Modular monolith. One Node/TypeScript API, one PostgreSQL database. Services are extracted only when there is a reason.

```
backend/src/
  config/        validated environment (fails fast, never prints secret values)
  database/      pool + transaction helper, migration runner, demo seed
  middleware/    authenticate, requireRole, audit, error handler
  modules/       auth, products, categories, cart, addresses, orders, payments,
                 reviews, support, admin, health   (one folder per domain)
  cache/         optional Redis
database/migrations/   plain SQL, applied in order, tracked in schema_migrations
infrastructure/docker/ backend image
docs/                  API reference, decisions
```

**Technology decisions** (see `docs/architecture/decisions.md`): Node + TypeScript + Express + `pg` + Zod. Plain SQL instead of an ORM so queries and transactions stay explicit. Python, Java and C++/Rust are **deliberately not included**: nothing needs them yet. Extension points: `PaymentProvider` for gateways, and an HTTP boundary for a future Python recommendation/analytics service.

## Run it

Requires Node 20+ and PostgreSQL 14+ (or Docker).

```bash
cp .env.example .env        # fill in JWT_SECRET (openssl rand -hex 32), DATABASE_URL, SEED_ADMIN_*
npm install
npm run migrate
npm run seed                # creates your admin + DEMO products (is_demo = true)
npm run dev:api             # http://localhost:4000/api/health
```

Docker: `docker compose up --build` (set `POSTGRES_PASSWORD` in `.env`), then run the seed once inside the `api` container.

## Running the whole stack

```bash
npm install
npm run migrate && npm run seed       # needs .env at the repo root (see .env.example)
npm run dev:all                       # API :4000, storefront :3000, admin :3001
# or individually: npm run dev:api | dev:web | dev:admin
npm run build:web && npm run build:admin
```

Each Next.js app reads one optional server-side variable, `API_URL` (default `http://localhost:4000/api`); see `frontend/.env.example` and `admin-panel/.env.example`. Nothing secret is ever sent to the browser.

**How the apps talk to the API:** the browser never sees the JWT. Each app has a same-origin proxy (`/api/proxy/*`) and session routes (`/api/session/*`) that keep the token in an HTTP-only, SameSite=Lax cookie (`sl_session` for the storefront, `sl_admin_session` for admin, so they don't clash on localhost). The admin app only accepts `admin`/`super_admin` logins and its proxy only forwards `admin/*`. Because requests are same-origin, no CORS changes are needed. The API still enforces every role check.

## Tests

End-to-end through both apps (starts nothing for you; run the three servers first against a throwaway DB):

```bash
ADMIN_EMAIL=owner@secondlife.test ADMIN_PASSWORD=... node tests/e2e/flow.mjs
```

## Backend tests

```bash
npm run typecheck
npm test                                                            # unit tests only
TEST_DATABASE_URL=postgres://user:pw@localhost/throwaway npm test   # plus end-to-end (use a throwaway DB!)
```

## Security notes

- Authorization is enforced on the server for every protected route. The user row is re-read per request, so disabling a user or changing a role takes effect immediately.
- All SQL is parameterised; input validated with Zod; Helmet, CORS allow-list, rate limits (stricter on login/register); no stack traces in responses.
- Secrets come from environment variables only. The seed refuses to run without an admin password you choose; there are no default credentials.
- Tokens are stateless Bearer tokens (12 h). No cookies, so no CSRF surface. There is no refresh or revocation yet.
- Admin actions (products, inventory, orders, customers, reviews, support) write to `audit_logs`.

## Not implemented yet

- **Browser-level tests (Playwright) and visual/responsive review.** Layouts use responsive Tailwind classes but were not checked in a real browser.
- **Address editing** (API has create/delete only), image upload (URLs only), password reset, email verification.
- **A real payment gateway.** `PAYMENT_PROVIDER=sandbox` only; payment rows are flagged `is_sandbox`. Real gateways should create a payment intent and confirm via webhook rather than charging inside the order transaction.
- **Image upload.** Products accept image URLs; file upload with validation, optimisation and a storage abstraction is still to do.
- Password reset and email verification, wishlist, notifications, coupons, refresh tokens, background jobs, centralised error tracking (health reports these as `not_implemented`).
- Python and Java services: intentionally absent.

## Roadmap

1. Real payment adapter (webhook-confirmed), image uploads, password reset and email.
2. Playwright browser tests and an accessibility/responsive review.
5. Python recommendation/analytics service once there is data worth modelling.
