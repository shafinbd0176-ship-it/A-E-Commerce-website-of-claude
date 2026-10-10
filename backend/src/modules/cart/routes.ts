import { Router } from "express";
import { z } from "zod";
import { pool } from "../../database/pool";
import { authenticate } from "../../middleware/auth";
import { HttpError } from "../../utils/errors";
import { asyncHandler, parse, uuid } from "../../utils/http";
import { computeTotals } from "../orders/pricing";

export const cartRouter = Router();
cartRouter.use(authenticate);

export async function readCart(userId: string) {
  const { rows } = await pool.query(
    `SELECT p.id AS product_id,p.name,p.slug,p.price_cents,p.stock,p.status,ci.quantity,
       (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY position LIMIT 1) AS image_url
     FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.user_id=$1 ORDER BY ci.updated_at`, [userId]);
  const items = rows.map((r) => ({ ...r, available: r.status === "active" && r.stock >= r.quantity }));
  return { items, ...computeTotals(items.map((i) => ({ unitPriceCents: i.price_cents, quantity: i.quantity }))) };
}

cartRouter.get("/", asyncHandler(async (req, res) => { res.json({ data: await readCart(req.user!.id) }); }));

cartRouter.put("/items/:productId", asyncHandler(async (req, res) => {
  const pid = parse(uuid, req.params.productId);
  const { quantity } = parse(z.object({ quantity: z.number().int().min(0).max(99) }), req.body);
  if (quantity === 0) await pool.query("DELETE FROM cart_items WHERE user_id=$1 AND product_id=$2", [req.user!.id, pid]);
  else {
    const p = (await pool.query("SELECT stock,status FROM products WHERE id=$1", [pid])).rows[0];
    if (!p || p.status !== "active") throw new HttpError(404, "This product is unavailable.", "not_found");
    if (quantity > p.stock) throw new HttpError(409, `Only ${p.stock} available.`, "insufficient_stock");
    await pool.query(
      `INSERT INTO cart_items (user_id,product_id,quantity) VALUES ($1,$2,$3)
       ON CONFLICT (user_id,product_id) DO UPDATE SET quantity=$3, updated_at=now()`, [req.user!.id, pid, quantity]);
  }
  res.json({ data: await readCart(req.user!.id) });
}));

cartRouter.delete("/", asyncHandler(async (req, res) => {
  await pool.query("DELETE FROM cart_items WHERE user_id=$1", [req.user!.id]);
  res.status(204).end();
}));
