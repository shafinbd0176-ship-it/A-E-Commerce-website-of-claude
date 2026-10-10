// End-to-end checks through the real storefront (3000) and admin (3001) servers, which proxy to the API (4000).
// Requires all three running against a throwaway database with a seeded admin:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e/flow.mjs
const WEB = process.env.WEB_URL ?? "http://localhost:3000", ADM = process.env.ADMIN_URL ?? "http://localhost:3001", API = process.env.API_URL ?? "http://localhost:4000/api";
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD"); process.exit(2); }

class Client {
  constructor(base) { this.base = base; this.jar = {}; }
  async req(path, { method = "GET", body, headers = {}, cookies = this.jar } = {}) {
    const ck = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(this.base + path, { method, redirect: "manual", headers: { ...(body !== undefined && { "content-type": "application/json", origin: this.base }), ...(ck && { cookie: ck }), ...headers } , ...(body !== undefined && { body: JSON.stringify(body) }) });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) { const [kv] = c.split(";"); const [k, ...v] = kv.split("="); if (/max-age=0|expires=thu, 01 jan 1970/i.test(c) || !v.join("=")) delete this.jar[k]; else this.jar[k] = v.join("="); }
    const text = await res.text(); let json; try { json = JSON.parse(text); } catch {}
    return { status: res.status, text, json, set, location: res.headers.get("location") };
  }
}
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`); };
const sfx = Math.random().toString(36).slice(2, 7);
const web = new Client(WEB), adm = new Client(ADM), anon = new Client(WEB), other = new Client(WEB);
const P = (c, p, m = "GET", b) => c.req(`/api/proxy/${p}`, { method: m, body: b });

// ---- public + protection
let r = await anon.req("/"); ok("storefront home renders", r.status === 200 && r.text.includes("SecondLife"), r.status);
r = await anon.req("/products"); ok("catalog renders", r.status === 200);
r = await anon.req("/cart"); ok("/cart without session redirects to login", r.status === 307 && r.location.includes("/login"), r.status + " " + r.location);
r = await anon.req("/account/orders"); ok("/account without session redirects to login", r.status === 307);
r = await P(anon, "admin/stats"); ok("storefront proxy refuses admin paths", r.status === 404, r.status);
r = await anon.req("/api/session/login", { method: "POST", body: { email: "a@b.co", password: "x" }, headers: { origin: "http://evil.example" } }); ok("cross-site login POST blocked", r.status === 403, r.status);
r = await adm.req("/orders"); ok("admin pages without session redirect to login", r.status === 307 && r.location.includes("/login"), r.status);
r = await P(adm, "products"); ok("admin proxy refuses non-admin API paths", r.status === 404 || r.status === 307, r.status);

// ---- customer signs up
const email = `buyer-${sfx}@t.test`;
r = await web.req("/api/session/register", { method: "POST", body: { name: "Buyer", email, password: "password-123" } });
ok("register sets HttpOnly session cookie", r.status === 200 && r.set.some((c) => /^sl_session=/.test(c) && /httponly/i.test(c)), r.status);
ok("register response contains no token", !/token|eyJ/.test(r.text), r.text.slice(0, 80));
const customerToken = web.jar.sl_session;
r = await anon.req("/api/session/register", { method: "POST", body: { name: "B", email, password: "password-123" } }); ok("duplicate email gives clear 409", r.status === 409 && /already exists/.test(r.json?.error?.message), r.text);
r = await anon.req("/api/session/register", { method: "POST", body: { name: "", email: "bad", password: "short" } }); ok("validation errors carry field details", r.status === 400 && r.json?.error?.details?.length >= 2, r.text);

// ---- admin app access control
r = await adm.req("/api/session/login", { method: "POST", body: { email, password: "password-123" } }); ok("customer cannot sign in to admin app", r.status === 403 && !adm.jar.sl_admin_session, r.status);
r = await adm.req("/api/session/login", { method: "POST", body: { email: ADMIN_EMAIL, password: "wrong-password!" } }); ok("admin login rejects wrong password", r.status === 401);
r = await adm.req("/api/session/login", { method: "POST", body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } }); ok("admin login sets its own cookie", r.status === 200 && adm.jar.sl_admin_session && !adm.jar.sl_session);
r = await adm.req("/orders", { cookies: { sl_session: customerToken } }); ok("customer cookie is useless on admin app", r.status === 307);
r = await fetch(`${API}/admin/stats`, { headers: { authorization: `Bearer ${customerToken}` } }); ok("API itself returns 403 for customer token on admin route", r.status === 403, r.status);

// ---- admin creates catalog data; storefront sees it
r = await P(adm, "admin/categories", "POST", { name: `Cat ${sfx}` }); ok("admin creates category", r.status === 201, r.text);
const catId = r.json?.data?.id;
r = await P(adm, "admin/products", "POST", { sku: `E2E-${sfx}`, name: `Lamp ${sfx}`, description: "d", categoryId: catId, priceCents: 1999, stock: 3, condition: "upcycled", status: "active", featured: false, specs: { CPU: "x" }, images: [{ url: "https://example.com/a.jpg", alt: "a" }] });
ok("admin creates product", r.status === 201, r.text); const pid = r.json?.data?.id, slug = r.json?.data?.slug;
r = await P(adm, "admin/products", "POST", { sku: "", name: "", priceCents: -5 }); ok("product validation errors surfaced", r.status === 400 && r.json.error.details.some((d) => d.field === "priceCents"), r.text);
r = await P(adm, `admin/products/${pid}`); ok("admin product detail (edit form data)", r.status === 200 && r.json.data.category_id === catId && r.json.data.images.length === 1, r.text);
r = await P(anon, `products?q=${sfx}`); ok("storefront lists new product at admin price", r.json?.data?.[0]?.price_cents === 1999, r.text);
r = await anon.req(`/products/${slug}`); ok("product page renders", r.status === 200 && r.text.includes(`Lamp ${sfx}`), r.status);
await P(adm, `admin/products/${pid}`, "PATCH", { priceCents: 1799 });
r = await P(anon, `products?q=${sfx}`); ok("admin price change reaches storefront", r.json?.data?.[0]?.price_cents === 1799);
r = await anon.req("/products/does-not-exist"); ok("missing product -> real 404 with not-found page", r.status === 404 && /not found/i.test(r.text), r.status);

// ---- cart + checkout
r = await P(web, `cart/items/${pid}`, "PUT", { quantity: 9 }); ok("cart refuses more than stock", r.status === 409, r.text);
r = await P(web, `cart/items/${pid}`, "PUT", { quantity: 2 }); ok("cart add/update", r.status === 200 && r.json.data.subtotalCents === 3598 && r.json.data.shippingCents === 900, r.text);
r = await web.req("/cart"); ok("cart page renders for customer", r.status === 200 && r.text.includes(`Lamp ${sfx}`), r.status);
const addr = { fullName: "Buyer", phone: "0170000", line1: "1 Road", city: "Dhaka", postalCode: "1200" };
r = await P(web, "orders", "POST", { address: addr, paymentMethod: "card", paymentToken: "tok_fail" }); ok("declined sandbox payment -> 402", r.status === 402, r.text);
r = await P(web, "cart"); ok("declined payment leaves cart intact", r.json.data.items.length === 1);
r = await P(web, "addresses", "POST", { ...addr, isDefault: true }); ok("address saved", r.status === 201); const addrId = r.json?.data?.id;
r = await web.req("/checkout"); ok("checkout page renders with SANDBOX notice", r.status === 200 && r.text.includes("SANDBOX"), r.status);
r = await P(web, "orders", "POST", { addressId: addrId, paymentMethod: "card" }); ok("order placed", r.status === 201, r.text); const oid = r.json?.data?.id;
r = await web.req(`/account/orders/${oid}?placed=1`); ok("order page shows sandbox payment label", r.status === 200 && r.text.includes("SANDBOX") && /placed/i.test(r.text), r.status);
r = await P(other, `orders/${oid}`); ok("anonymous cannot read an order", r.status === 401);
const o2 = await other.req("/api/session/register", { method: "POST", body: { name: "Other", email: `o-${sfx}@t.test`, password: "password-123" } });
r = await P(other, `orders/${oid}`); ok("another customer cannot read the order", r.status === 404, r.status);

// ---- admin manages the order; customer sees it
r = await adm.req(`/orders/${oid}`); ok("admin order page renders", r.status === 200 && r.text.includes("SANDBOX"));
r = await P(adm, `admin/orders/${oid}/status`, "PATCH", { status: "delivered" }); ok("invalid status jump refused", r.status === 409, r.text);
for (const s of ["confirmed", "processing", "shipped", "delivered"]) { r = await P(adm, `admin/orders/${oid}/status`, "PATCH", { status: s }); if (r.status !== 200) ok(`order -> ${s}`, false, r.text); }
r = await P(web, `orders/${oid}`); ok("customer sees admin's status change", r.json?.data?.status === "delivered", r.text);
r = await P(web, `reviews/products/${pid}`, "POST", { rating: 5, body: "Lovely" }); ok("verified-purchase review accepted", r.status === 201, r.text);
r = await P(other, `reviews/products/${pid}`, "POST", { rating: 1, body: "x" }); ok("non-buyer review refused", r.status === 403, r.text);

// ---- support round trip
r = await P(web, "support/tickets", "POST", { subject: "Question", body: "Hello" }); ok("customer opens ticket", r.status === 201);
r = await P(adm, "admin/support/tickets"); const t = r.json?.data?.find((x) => x.subject === "Question" && x.email === email); ok("ticket visible to admin", !!t);
r = await P(adm, `admin/support/tickets/${t?.id}/messages`, "POST", { body: "Reply from staff" }); ok("admin replies", r.status === 201);
r = await web.req("/account/support"); ok("customer sees admin reply", r.status === 200 && r.text.includes("Reply from staff"));

// ---- every admin page renders
for (const p of ["/", "/products", `/products/${pid}`, "/products/new", "/categories", "/orders", "/customers", "/payments", "/reviews", "/support", "/health"]) { r = await adm.req(p); ok(`admin page ${p}`, r.status === 200, r.status); }
r = await adm.req("/health"); ok("health page labels unbuilt features honestly", /Not implemented/.test(r.text) && /SANDBOX/i.test(r.text));
r = await adm.req(`/products/${pid}`); ok("edit page prefilled", r.text.includes(`Lamp ${sfx}`));

// ---- session safety
r = await anon.req("/api/proxy/auth/me", { cookies: { sl_session: "garbage.token.value" } }); ok("invalid session -> 401 and cookie cleared", r.status === 401 && r.set.some((c) => /sl_session=;|Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c)), r.status + " " + r.set);
r = await web.req("/api/session/logout", { method: "POST", body: {} }); ok("logout clears cookie", !web.jar.sl_session);
r = await web.req("/cart"); ok("after logout cart redirects to login", r.status === 307);

// ---- admin disables account / archives product
const custId = (await P(adm, `admin/customers?q=${encodeURIComponent(email)}`)).json?.data?.[0]?.id;
r = await P(adm, `admin/customers/${custId}/status`, "PATCH", { status: "disabled" }); ok("admin disables customer", r.status === 200);
r = await fetch(`${API}/orders`, { headers: { authorization: `Bearer ${customerToken}` } }); ok("disabled customer's token stops working immediately", r.status === 401, r.status);
r = await P(adm, `admin/products/${pid}`, "DELETE"); ok("admin archives product", r.status === 204, r.status);
r = await P(anon, `products?q=${sfx}`); ok("archived product leaves storefront", r.json?.data?.length === 0);
r = await P(adm, "admin/audit-logs"); ok("audit log recorded admin actions", ["product.create", "order.status", "customer.disable", "product.archive"].every((a) => r.json?.data?.some((l) => l.action === a)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
