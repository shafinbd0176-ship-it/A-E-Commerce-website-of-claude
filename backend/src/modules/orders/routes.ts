import { Router } from "express";
import { PoolClient } from "pg";
import { z } from "zod";
import { pool, tx } from "../../database/pool";
import { authenticate } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { HttpError, notFound } from "../../utils/errors";
import { asyncHandler, pageMeta, paging, parse, uuid } from "../../utils/http";
import { addressSchema } from "../addresses/routes";
import { getPaymentProvider } from "../payments/provider";
import { canTransition, computeTotals } from "./pricing";

export const ordersRouter = Router();
ordersRouter.use(authenticate);

const checkoutBody = z.object({
  addressId: z.string().uuid().optional(),
  address: addressSchema.omit({ isDefault: true }).optional(),
  paymentMethod: z.enum(["card", "cod"]),
  paymentToken: z.string().max(200).optional(),
}).refine((b) => b.addressId || b.address, { message: "Choose or enter a delivery address.", path: ["address"] });

/**
 * Checkout. One transaction: lock the products, verify stock, snapshot prices, decrement stock,
 * create order + items + payment, clear cart. Any failure (including a declined payment) rolls everything back.
 * NOTE: real gateways should use create-intent + webhook verification instead of charging inside a transaction.
 */
ordersRouter.post("/", asyncHandler(async (req, res) => {
  const b = parse(checkoutBody, req.body);
  const uid = req.user!.id;
  const order = await tx(async (c) => {
    let addr: Record<string, unknown>;
    if (b.addressId) {
      const a = (await c.query("SELECT * FROM addresses WHERE id=$1 AND user_id=$2", [b.addressId, uid])).rows[0];
      if (!a) throw notFound("Address");
      addr = { fullName: a.full_name, phone: a.phone, line1: a.line1, city: a.city, region: a.region, postalCode: a.postal_code, notes: a.notes };
    } else addr = b.address!;

    const lines = (await c.query(
      `SELECT p.id,p.name,p.price_cents,p.stock,p.status,ci.quantity FROM cart_items ci JOIN products p ON p.id=ci.product_id
       WHERE ci.user_id=$1 ORDER BY p.id FOR UPDATE OF p`, [uid])).rows;
    if (!lines.length) throw new HttpError(400, "Your cart is empty.", "empty_cart");
    for (const l of lines) {
      if (l.status !== "active") throw new HttpError(409, `${l.name} is no longer available.`, "unavailable");
      if (l.quantity > l.stock) throw new HttpError(409, `Only ${l.stock} of ${l.name} left.`, "insufficient_stock");
    }
    const t = computeTotals(lines.map((l) => ({ unitPriceCents: l.price_cents, quantity: l.quantity })));
    const o = (await c.query(
      `INSERT INTO orders (user_id,subtotal_cents,shipping_cents,total_cents,shipping_address) VALUES ($1,$2,$3,$4,$5) RETURNING id,order_number`,
      [uid, t.subtotalCents, t.shippingCents, t.totalCents, addr])).rows[0];
    for (const l of lines) {
      await c.query("INSERT INTO order_items (order_id,product_id,name,unit_price_cents,quantity) VALUES ($1,$2,$3,$4,$5)", [o.id, l.id, l.name, l.price_cents, l.quantity]);
      await c.query("UPDATE products SET stock=stock-$2, updated_at=now() WHERE id=$1", [l.id, l.quantity]);
    }
    if (b.paymentMethod === "card") {
      const provider = getPaymentProvider();
      const r = await provider.createPayment({ orderRef: String(o.order_number), amountCents: t.totalCents, token: b.paymentToken });
      if (r.status === "failed") throw new HttpError(402, r.message ?? "We couldn't complete your payment. Please try again.", "payment_failed");
      await c.query("INSERT INTO payments (order_id,provider,provider_ref,amount_cents,status,is_sandbox) VALUES ($1,$2,$3,$4,$5,$6)", [o.id, provider.name, r.providerRef, t.totalCents, r.status, provider.isSandbox]);
    } else {
      await c.query("INSERT INTO payments (order_id,provider,amount_cents,status) VALUES ($1,'cod',$2,'pending')", [o.id, t.totalCents]);
    }
    await c.query("DELETE FROM cart_items WHERE user_id=$1", [uid]);
    await audit(c, uid, "order.create", "order", o.id, { orderNumber: o.order_number, totalCents: t.totalCents });
    return { id: o.id, orderNumber: o.order_number, ...t };
  });
  res.status(201).json({ data: order });
}));

ordersRouter.get("/", asyncHandler(async (req, res) => {
  const q = parse(paging, req.query);
  const total = (await pool.query("SELECT count(*)::int n FROM orders WHERE user_id=$1", [req.user!.id])).rows[0].n;
  const rows = (await pool.query(
    `SELECT o.id,o.order_number,o.status,o.total_cents,o.created_at,
       (SELECT status FROM payments p WHERE p.order_id=o.id ORDER BY created_at DESC LIMIT 1) AS payment_status
     FROM orders o WHERE o.user_id=$1 ORDER BY o.created_at DESC LIMIT $2 OFFSET $3`, [req.user!.id, q.pageSize, (q.page - 1) * q.pageSize])).rows;
  res.json({ data: rows, meta: pageMeta(q.page, q.pageSize, total) });
}));

export async function orderDetail(db: { query: PoolClient["query"] }, id: string, userId?: string) {
  const o = (await db.query(`SELECT * FROM orders WHERE id=$1 ${userId ? "AND user_id=$2" : ""}`, userId ? [id, userId] : [id])).rows[0];
  if (!o) throw notFound("Order");
  const [items, payments] = await Promise.all([
    db.query("SELECT product_id,name,unit_price_cents,quantity FROM order_items WHERE order_id=$1", [id]),
    db.query("SELECT provider,status,amount_cents,is_sandbox,created_at FROM payments WHERE order_id=$1 ORDER BY created_at", [id]),
  ]);
  return { ...o, items: items.rows, payments: payments.rows };
}
ordersRouter.get("/:id", asyncHandler(async (req, res) => {
  res.json({ data: await orderDetail(pool, parse(uuid, req.params.id), req.user!.id) });
}));

/** Applies a status change, restocking and refunding on cancellation. Used by customers (pending only) and admins. */
export async function changeOrderStatus(c: PoolClient, orderId: string, to: string, actorId: string, opts: { onlyIfPending?: boolean; userId?: string } = {}) {
  const o = (await c.query(`SELECT id,status FROM orders WHERE id=$1 ${opts.userId ? "AND user_id=$2" : ""} FOR UPDATE`, opts.userId ? [orderId, opts.userId] : [orderId])).rows[0];
  if (!o) throw notFound("Order");
  if (opts.onlyIfPending && o.status !== "pending") throw new HttpError(409, "Only pending orders can be cancelled here. Please contact support.", "not_cancellable");
  if (!canTransition(o.status, to)) throw new HttpError(409, `An order that is ${o.status} can't be changed to ${to}.`, "invalid_transition");
  if (to === "cancelled") {
    await c.query(`UPDATE products p SET stock=p.stock+oi.quantity FROM order_items oi WHERE oi.order_id=$1 AND oi.product_id=p.id`, [orderId]);
    for (const p of (await c.query("SELECT id,provider,provider_ref,amount_cents FROM payments WHERE order_id=$1 AND status='paid'", [orderId])).rows) {
      const ok = p.provider === getPaymentProvider().name ? (await getPaymentProvider().refundPayment(p.provider_ref, p.amount_cents)).ok : false;
      if (!ok) throw new HttpError(502, "The refund could not be completed. The order was not cancelled.", "refund_failed");
      await c.query("UPDATE payments SET status='refunded', updated_at=now() WHERE id=$1", [p.id]);
    }
  }
  if (to === "delivered") await c.query("UPDATE payments SET status='paid', updated_at=now() WHERE order_id=$1 AND provider='cod' AND status='pending'", [orderId]);
  await c.query("UPDATE orders SET status=$2, updated_at=now() WHERE id=$1", [orderId, to]);
  await audit(c, actorId, "order.status", "order", orderId, { from: o.status, to });
}

ordersRouter.post("/:id/cancel", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  await tx((c) => changeOrderStatus(c, id, "cancelled", req.user!.id, { onlyIfPending: true, userId: req.user!.id }));
  res.json({ ok: true });
}));
