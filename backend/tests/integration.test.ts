import bcrypt from "bcryptjs";
import { AddressInfo } from "net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const run = process.env.TEST_DATABASE_URL ? describe : describe.skip;

run("end-to-end shop flow (real Postgres)", () => {
  let base = "", close = async () => {}, pool: import("pg").Pool;
  const sfx = Math.random().toString(36).slice(2, 8);
  const api = async (method: string, path: string, body?: unknown, token?: string) => {
    const r = await fetch(base + "/api" + path, { method, headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: r.status === 204 ? null : await r.json() };
  };
  const addr = { fullName: "Test Buyer", phone: "01700000000", line1: "1 Test Rd", city: "Dhaka", postalCode: "1200" };
  let admin = "", cust = "", custId = "", prodId = "", orderId = "";

  beforeAll(async () => {
    const { migrate } = await import("../src/database/migrate");
    const { createApp } = await import("../src/app");
    ({ pool } = await import("../src/database/pool"));
    await migrate();
    await pool.query("INSERT INTO users (email,password_hash,name,role) VALUES ($1,$2,'Admin','admin')", [`admin-${sfx}@t.test`, await bcrypt.hash("admin-password-1", 4)]);
    const s = createApp().listen(0);
    base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
    close = () => new Promise((r) => s.close(() => r()));
    admin = (await api("POST", "/auth/login", { email: `admin-${sfx}@t.test`, password: "admin-password-1" })).body.token;
  });
  afterAll(async () => { await close(); await pool?.end(); });

  it("customer signs up; wrong password and duplicate email are rejected", async () => {
    const r = await api("POST", "/auth/register", { name: "Buyer", email: `c-${sfx}@t.test`, password: "password-123" });
    expect(r.status).toBe(201); cust = r.body.token; custId = r.body.user.id;
    expect((await api("POST", "/auth/register", { name: "B", email: `c-${sfx}@t.test`, password: "password-123" })).status).toBe(409);
    expect((await api("POST", "/auth/login", { email: `c-${sfx}@t.test`, password: "nope-nope-1" })).status).toBe(401);
  });
  it("customer can NOT reach admin APIs; anonymous gets 401", async () => {
    expect((await api("GET", "/admin/stats", undefined, cust)).status).toBe(403);
    expect((await api("POST", "/admin/products", { sku: "X", name: "X", priceCents: 1 }, cust)).status).toBe(403);
    expect((await api("GET", "/admin/stats")).status).toBe(401);
    expect((await api("PATCH", "/admin/users/" + custId + "/role", { role: "admin" }, admin)).status).toBe(403); // admin, not super_admin
  });
  it("admin creates a product and the storefront shows it; price edits propagate", async () => {
    const c = await api("POST", "/admin/products", { sku: `T-${sfx}`, name: `Test Lamp ${sfx}`, priceCents: 5000, stock: 3, status: "active", images: [{ url: "https://example.com/a.jpg", alt: "lamp" }] }, admin);
    expect(c.status).toBe(201); prodId = c.body.data.id;
    const list = await api("GET", `/products?q=${sfx}`);
    expect(list.body.data).toHaveLength(1); expect(list.body.data[0].price_cents).toBe(5000);
    await api("PATCH", `/admin/products/${prodId}`, { priceCents: 4500 }, admin);
    expect((await api("GET", `/products?q=${sfx}`)).body.data[0].price_cents).toBe(4500);
  });
  it("validation errors are clear", async () => {
    const r = await api("POST", "/admin/products", { sku: "", name: "", priceCents: -1 }, admin);
    expect(r.status).toBe(400); expect(r.body.error.code).toBe("validation_error");
  });
  it("cart enforces stock", async () => {
    expect((await api("PUT", `/cart/items/${prodId}`, { quantity: 9 }, cust)).status).toBe(409);
    const ok = await api("PUT", `/cart/items/${prodId}`, { quantity: 2 }, cust);
    expect(ok.body.data.subtotalCents).toBe(9000); expect(ok.body.data.shippingCents).toBe(900);
  });
  it("a declined card rolls back everything: stock and cart unchanged", async () => {
    const r = await api("POST", "/orders", { address: addr, paymentMethod: "card", paymentToken: "tok_fail" }, cust);
    expect(r.status).toBe(402);
    expect((await pool.query("SELECT stock FROM products WHERE id=$1", [prodId])).rows[0].stock).toBe(3);
    expect((await api("GET", "/cart", undefined, cust)).body.data.items).toHaveLength(1);
    expect((await api("GET", "/orders", undefined, cust)).body.data).toHaveLength(0);
  });
  it("checkout creates the order, decrements stock, clears cart", async () => {
    const r = await api("POST", "/orders", { address: addr, paymentMethod: "card" }, cust);
    expect(r.status).toBe(201); orderId = r.body.data.id; expect(r.body.data.totalCents).toBe(9900);
    expect((await pool.query("SELECT stock FROM products WHERE id=$1", [prodId])).rows[0].stock).toBe(1);
    expect((await api("GET", "/cart", undefined, cust)).body.data.items).toHaveLength(0);
    const d = (await api("GET", `/orders/${orderId}`, undefined, cust)).body.data;
    expect(d.payments[0]).toMatchObject({ status: "paid", is_sandbox: true });
  });
  it("another customer cannot read this order", async () => {
    const o = await api("POST", "/auth/register", { name: "Other", email: `o-${sfx}@t.test`, password: "password-123" });
    expect((await api("GET", `/orders/${orderId}`, undefined, o.body.token)).status).toBe(404);
  });
  it("admin status changes reach the customer; invalid jumps are refused", async () => {
    expect((await api("PATCH", `/admin/orders/${orderId}/status`, { status: "delivered" }, admin)).status).toBe(409);
    for (const s of ["confirmed", "processing", "shipped"]) expect((await api("PATCH", `/admin/orders/${orderId}/status`, { status: s }, admin)).status).toBe(200);
    expect((await api("GET", `/orders/${orderId}`, undefined, cust)).body.data.status).toBe("shipped");
    await api("PATCH", `/admin/orders/${orderId}/status`, { status: "delivered" }, admin);
  });
  it("reviews require a delivered purchase, once only; admin can remove", async () => {
    const r = await api("POST", `/reviews/products/${prodId}`, { rating: 5, body: "Great" }, cust);
    expect(r.status).toBe(201);
    expect((await api("POST", `/reviews/products/${prodId}`, { rating: 5, body: "Again" }, cust)).status).toBe(409);
    const slug = (await pool.query("SELECT slug FROM products WHERE id=$1", [prodId])).rows[0].slug;
    expect((await api("GET", `/products/${slug}`)).body.data.reviews).toHaveLength(1);
    await api("DELETE", `/admin/reviews/${r.body.data.id}`, undefined, admin);
    expect((await api("GET", `/products/${slug}`)).body.data.reviews).toHaveLength(0);
  });
  it("support: question reaches admin, reply reaches customer", async () => {
    const t = await api("POST", "/support/tickets", { subject: "Where is it?", body: "Hello" }, cust);
    expect(t.status).toBe(201);
    expect((await api("POST", `/admin/support/tickets/${t.body.data.id}/messages`, { body: "On its way" }, admin)).status).toBe(201);
    const mine = (await api("GET", "/support/tickets", undefined, cust)).body.data[0];
    expect(mine.messages.map((m: { is_staff: boolean }) => m.is_staff)).toEqual([false, true]);
  });
  it("cancelling restocks; archived products leave the storefront; disabled users are locked out at once", async () => {
    await api("PUT", `/cart/items/${prodId}`, { quantity: 1 }, cust);
    const o = await api("POST", "/orders", { address: addr, paymentMethod: "cod" }, cust);
    expect((await pool.query("SELECT stock FROM products WHERE id=$1", [prodId])).rows[0].stock).toBe(0);
    expect((await api("POST", `/orders/${o.body.data.id}/cancel`, undefined, cust)).status).toBe(200);
    expect((await pool.query("SELECT stock FROM products WHERE id=$1", [prodId])).rows[0].stock).toBe(1);
    await api("DELETE", `/admin/products/${prodId}`, undefined, admin);
    expect((await api("GET", `/products?q=${sfx}`)).body.data).toHaveLength(0);
    expect((await api("PATCH", `/admin/customers/${custId}/status`, { status: "disabled" }, admin)).status).toBe(200);
    expect((await api("GET", "/orders", undefined, cust)).status).toBe(401);
    expect((await api("POST", "/auth/login", { email: `c-${sfx}@t.test`, password: "password-123" })).status).toBe(403);
  });
  it("audit log and honest health", async () => {
    const logs = (await api("GET", "/admin/audit-logs", undefined, admin)).body.data.map((l: { action: string }) => l.action);
    expect(logs).toEqual(expect.arrayContaining(["product.create", "product.update", "order.status", "product.archive", "customer.disable"]));
    const h = (await api("GET", "/admin/health", undefined, admin)).body.data;
    expect(h.database.status).toBe("up"); expect(h.cache.status).toBe("not_configured"); expect(h.backgroundJobs.status).toBe("not_implemented");
    expect((await api("GET", "/health")).body.status).toBe("ok");
  });
});
