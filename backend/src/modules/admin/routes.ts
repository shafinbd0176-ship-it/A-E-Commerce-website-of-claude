import { Router } from "express";
import { z } from "zod";
import { redis } from "../../cache/redis";
import { pool, tx } from "../../database/pool";
import { adminOnly, requireRole } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { HttpError, notFound } from "../../utils/errors";
import { asyncHandler, pageMeta, paging, parse, uuid } from "../../utils/http";
import { changeOrderStatus, orderDetail } from "../orders/routes";
import { getPaymentProvider } from "../payments/provider";

export const adminRouter = Router();
adminRouter.use(adminOnly);
const offset = (q: { page: number; pageSize: number }) => (q.page - 1) * q.pageSize;

adminRouter.get("/stats", asyncHandler(async (_req, res) => {
  const one = async (sql: string) => (await pool.query(sql)).rows[0];
  const [t, recentOrders, recentCustomers, lowStock, tickets, reviews] = await Promise.all([
    one(`SELECT
      (SELECT coalesce(sum(total_cents),0)::bigint FROM orders WHERE status<>'cancelled') AS sales_cents,
      (SELECT count(*)::int FROM orders) AS orders,
      (SELECT count(*)::int FROM orders WHERE status='pending') AS pending_orders,
      (SELECT count(*)::int FROM orders WHERE status='delivered') AS delivered_orders,
      (SELECT count(*)::int FROM users WHERE role='customer') AS customers,
      (SELECT count(*)::int FROM products WHERE status<>'archived') AS products,
      (SELECT count(*)::int FROM support_tickets WHERE status<>'resolved') AS open_tickets`),
    pool.query("SELECT o.id,o.order_number,o.status,o.total_cents,o.created_at,u.name AS customer FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 5"),
    pool.query("SELECT id,name,email,created_at FROM users WHERE role='customer' ORDER BY created_at DESC LIMIT 5"),
    pool.query("SELECT id,name,sku,stock FROM products WHERE status='active' AND stock<=3 ORDER BY stock,name LIMIT 10"),
    pool.query("SELECT t.id,t.subject,t.status,u.name AS customer FROM support_tickets t JOIN users u ON u.id=t.user_id ORDER BY t.updated_at DESC LIMIT 5"),
    pool.query("SELECT r.id,r.rating,p.name AS product FROM reviews r JOIN products p ON p.id=r.product_id WHERE r.status='visible' ORDER BY r.created_at DESC LIMIT 5"),
  ]);
  res.json({ data: { totals: t, recentOrders: recentOrders.rows, recentCustomers: recentCustomers.rows, lowStock: lowStock.rows, recentTickets: tickets.rows, recentReviews: reviews.rows } });
}));

adminRouter.get("/customers", asyncHandler(async (req, res) => {
  const q = parse(paging.extend({ q: z.string().trim().max(100).optional(), status: z.enum(["active", "disabled"]).optional() }), req.query);
  const where = ["u.role='customer'"], args: unknown[] = [];
  if (q.q) { args.push(`%${q.q.replace(/[%_]/g, "")}%`); where.push(`(u.name ILIKE $${args.length} OR u.email ILIKE $${args.length})`); }
  if (q.status) { args.push(q.status); where.push(`u.status=$${args.length}`); }
  const w = where.join(" AND ");
  const total = (await pool.query(`SELECT count(*)::int n FROM users u WHERE ${w}`, args)).rows[0].n;
  const rows = (await pool.query(
    `SELECT u.id,u.name,u.email,u.status,u.created_at,
       (SELECT count(*)::int FROM orders o WHERE o.user_id=u.id) AS order_count,
       (SELECT coalesce(sum(total_cents),0)::bigint FROM orders o WHERE o.user_id=u.id AND o.status<>'cancelled') AS spent_cents
     FROM users u WHERE ${w} ORDER BY u.created_at DESC LIMIT ${q.pageSize} OFFSET ${offset(q)}`, args)).rows;
  res.json({ data: rows, meta: pageMeta(q.page, q.pageSize, total) });
}));
adminRouter.get("/customers/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const u = (await pool.query("SELECT id,name,email,status,role,created_at FROM users WHERE id=$1", [id])).rows[0]; // never selects password_hash
  if (!u) throw notFound("Customer");
  const orders = (await pool.query("SELECT id,order_number,status,total_cents,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50", [id])).rows;
  res.json({ data: { ...u, orders } });
}));
adminRouter.patch("/customers/:id/status", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(z.object({ status: z.enum(["active", "disabled"]) }), req.body);
  if (id === req.user!.id) throw new HttpError(400, "You can't change your own account status.", "self_action");
  const r = await pool.query("UPDATE users SET status=$2, updated_at=now() WHERE id=$1 AND role='customer'", [id, b.status]);
  if (!r.rowCount) throw notFound("Customer");
  await audit(pool, req.user!.id, `customer.${b.status === "disabled" ? "disable" : "restore"}`, "user", id);
  res.json({ ok: true });
}));

// Promoting or demoting staff is limited to super admins.
adminRouter.patch("/users/:id/role", requireRole("super_admin"), asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(z.object({ role: z.enum(["customer", "admin"]) }), req.body);
  if (id === req.user!.id) throw new HttpError(400, "You can't change your own role.", "self_action");
  const r = await pool.query("UPDATE users SET role=$2, updated_at=now() WHERE id=$1 AND role<>'super_admin'", [id, b.role]);
  if (!r.rowCount) throw notFound("User");
  await audit(pool, req.user!.id, "user.role", "user", id, b);
  res.json({ ok: true });
}));

adminRouter.get("/orders", asyncHandler(async (req, res) => {
  const q = parse(paging.extend({ q: z.string().trim().max(100).optional(), status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]).optional() }), req.query);
  const where: string[] = [], args: unknown[] = [];
  if (q.status) { args.push(q.status); where.push(`o.status=$${args.length}`); }
  if (q.q) { args.push(`%${q.q.replace(/[%_]/g, "")}%`); where.push(`(o.order_number::text ILIKE $${args.length} OR u.name ILIKE $${args.length} OR u.email ILIKE $${args.length})`); }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const from = `FROM orders o JOIN users u ON u.id=o.user_id ${w}`;
  const total = (await pool.query(`SELECT count(*)::int n ${from}`, args)).rows[0].n;
  const rows = (await pool.query(
    `SELECT o.id,o.order_number,o.status,o.total_cents,o.created_at,u.name AS customer,u.email,
       (SELECT status FROM payments p WHERE p.order_id=o.id ORDER BY created_at DESC LIMIT 1) AS payment_status
     ${from} ORDER BY o.created_at DESC LIMIT ${q.pageSize} OFFSET ${offset(q)}`, args)).rows;
  res.json({ data: rows, meta: pageMeta(q.page, q.pageSize, total) });
}));
adminRouter.get("/orders/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const o = await orderDetail(pool, id);
  const u = (await pool.query("SELECT id,name,email FROM users WHERE id=$1", [o.user_id])).rows[0];
  res.json({ data: { ...o, customer: u } });
}));
adminRouter.patch("/orders/:id/status", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(z.object({ status: z.enum(["confirmed", "processing", "shipped", "delivered", "cancelled"]) }), req.body);
  await tx((c) => changeOrderStatus(c, id, b.status, req.user!.id));
  res.json({ ok: true });
}));

adminRouter.get("/payments", asyncHandler(async (req, res) => {
  const q = parse(paging, req.query);
  const total = (await pool.query("SELECT count(*)::int n FROM payments")).rows[0].n;
  const rows = (await pool.query(
    `SELECT p.id,p.provider,p.status,p.amount_cents,p.is_sandbox,p.created_at,o.order_number,u.name AS customer
     FROM payments p JOIN orders o ON o.id=p.order_id JOIN users u ON u.id=o.user_id ORDER BY p.created_at DESC LIMIT ${q.pageSize} OFFSET ${offset(q)}`)).rows;
  res.json({ data: rows, meta: pageMeta(q.page, q.pageSize, total) });
}));

adminRouter.get("/audit-logs", asyncHandler(async (req, res) => {
  const q = parse(paging, req.query);
  const rows = (await pool.query(
    `SELECT a.id,a.action,a.entity,a.entity_id,a.meta,a.created_at,u.email AS actor FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id
     ORDER BY a.id DESC LIMIT ${q.pageSize} OFFSET ${offset(q)}`)).rows;
  res.json({ data: rows });
}));

/** Real checks only. Anything not implemented says so instead of reporting "OK". */
adminRouter.get("/health", asyncHandler(async (_req, res) => {
  const time = async <T>(f: () => Promise<T>) => { const t = Date.now(); try { await f(); return { status: "up", latencyMs: Date.now() - t }; } catch (e) { return { status: "down", error: (e as Error).message.slice(0, 120) }; } };
  const db = await time(() => pool.query("SELECT 1"));
  const migrations = db.status === "up" ? (await pool.query("SELECT count(*)::int n FROM schema_migrations")).rows[0].n : null;
  const r = redis;
  const cache = r ? await time(async () => { if (r.status === "wait") await r.connect(); await r.ping(); }) : { status: "not_configured" };
  const p = getPaymentProvider();
  res.json({ data: {
    api: { status: "up", uptimeSec: Math.round(process.uptime()) },
    database: { ...db, migrationsApplied: migrations },
    cache,
    payments: { provider: p.name, mode: p.isSandbox ? "sandbox (no real money moves)" : "live" },
    backgroundJobs: { status: "not_implemented" },
    errorTracking: { status: "not_implemented", note: "Errors are written to stdout as JSON. Connect a log/error service to surface them here." },
    pythonServices: { status: "not_implemented" },
  } });
}));
