# API reference

Base path `/api`. JSON in/out. Auth: `Authorization: Bearer <token>`.
Errors: `{ "error": { "code", "message", "details?" } }`. Lists: `{ "data": [...], "meta": { page, pageSize, total, totalPages } }`. Money is integer cents.

## Public
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | liveness/readiness |
| POST | `/auth/register`, `/auth/login` | rate limited |
| GET | `/products` | `q, category, condition, minPrice, maxPrice, inStock, featured, sort, page, pageSize` |
| GET | `/products/:slug` | images, reviews, related |
| GET | `/categories` | cached when Redis is configured |

## Customer (token)
| Method | Path | Notes |
|---|---|---|
| GET | `/auth/me` | |
| GET / PUT / DELETE | `/cart`, `/cart/items/:productId`, `/cart` | PUT `{quantity}`; 0 removes |
| GET / POST / DELETE | `/addresses`, `/addresses/:id` | |
| POST | `/orders` | `{addressId or address, paymentMethod: "card" or "cod", paymentToken?}` (`tok_fail` declines in sandbox) |
| GET | `/orders`, `/orders/:id` | own orders only |
| POST | `/orders/:id/cancel` | pending only |
| POST | `/reviews/products/:productId` | delivered purchase required, once per product |
| GET / POST | `/support/tickets`, `/support/tickets/:id/messages` | |

## Admin (role `admin` or `super_admin`)
| Method | Path |
|---|---|
| GET | `/admin/stats`, `/admin/health`, `/admin/audit-logs`, `/admin/payments` |
| GET / POST / PATCH / DELETE | `/admin/products`, `/admin/products/:id` (DELETE archives). `GET /admin/products/:id` returns the full record incl. `category_id` and images for the edit form |
| POST | `/admin/products/:id/stock` `{delta, reason}` |
| POST / PATCH / DELETE | `/admin/categories`, `/admin/categories/:id` |
| GET / PATCH | `/admin/orders`, `/admin/orders/:id`, `/admin/orders/:id/status` |
| GET / PATCH | `/admin/customers`, `/admin/customers/:id`, `/admin/customers/:id/status` |
| GET / DELETE | `/admin/reviews`, `/admin/reviews/:id` (soft remove) |
| GET / POST / PATCH | `/admin/support/tickets`, `/…/:id/messages`, `/…/:id` |
| PATCH | `/admin/users/:id/role` (**super_admin only**) |

Order flow: `pending → confirmed → processing → shipped → delivered`. `cancelled` is allowed before shipping and restocks and refunds.
