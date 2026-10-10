import { Router } from "express";
import { z } from "zod";
import { pool } from "../../database/pool";
import { adminOnly, authenticate } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { HttpError, notFound } from "../../utils/errors";
import { asyncHandler, pageMeta, paging, parse, uuid } from "../../utils/http";

export const reviewsRouter = Router();
export const adminReviewsRouter = Router();

// Only customers with a delivered order containing the product may review it, once per product.
reviewsRouter.post("/products/:id", authenticate, asyncHandler(async (req, res) => {
  const pid = parse(uuid, req.params.id);
  const b = parse(z.object({ rating: z.number().int().min(1).max(5), body: z.string().trim().min(1, "Write a few words.").max(2000) }), req.body);
  const ok = (await pool.query(
    `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.user_id=$1 AND oi.product_id=$2 AND o.status='delivered' LIMIT 1`, [req.user!.id, pid])).rowCount;
  if (!ok) throw new HttpError(403, "You can review a product after your order has been delivered.", "not_purchased");
  const r = await pool.query(
    "INSERT INTO reviews (product_id,user_id,rating,body) VALUES ($1,$2,$3,$4) ON CONFLICT (product_id,user_id) DO NOTHING RETURNING id", [pid, req.user!.id, b.rating, b.body]);
  if (!r.rows[0]) throw new HttpError(409, "You've already reviewed this product.", "already_reviewed");
  res.status(201).json({ data: r.rows[0] });
}));

adminReviewsRouter.use(adminOnly);
adminReviewsRouter.get("/", asyncHandler(async (req, res) => {
  const q = parse(paging, req.query);
  const total = (await pool.query("SELECT count(*)::int n FROM reviews")).rows[0].n;
  const rows = (await pool.query(
    `SELECT r.id,r.rating,r.body,r.status,r.created_at,p.name AS product,u.name AS author FROM reviews r
     JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT $1 OFFSET $2`, [q.pageSize, (q.page - 1) * q.pageSize])).rows;
  res.json({ data: rows, meta: pageMeta(q.page, q.pageSize, total) });
}));
adminReviewsRouter.delete("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const r = await pool.query("UPDATE reviews SET status='removed' WHERE id=$1", [id]);
  if (!r.rowCount) throw notFound("Review");
  await audit(pool, req.user!.id, "review.remove", "review", id);
  res.status(204).end();
}));
