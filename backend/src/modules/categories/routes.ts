import { Router } from "express";
import { z } from "zod";
import { cached, invalidate } from "../../cache/redis";
import { pool } from "../../database/pool";
import { adminOnly } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { notFound } from "../../utils/errors";
import { asyncHandler, parse, slugify, uuid } from "../../utils/http";

const KEY = "categories:v1";
export const categoriesRouter = Router();
export const adminCategoriesRouter = Router();

categoriesRouter.get("/", asyncHandler(async (_req, res) => {
  const data = await cached(KEY, 300, async () => (await pool.query(
    `SELECT c.id,c.name,c.slug,count(p.id) FILTER (WHERE p.status='active')::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY c.name`)).rows);
  res.json({ data });
}));

const body = z.object({ name: z.string().trim().min(1).max(60) });
adminCategoriesRouter.use(adminOnly);
adminCategoriesRouter.post("/", asyncHandler(async (req, res) => {
  const b = parse(body, req.body);
  const { rows } = await pool.query("INSERT INTO categories (name,slug) VALUES ($1,$2) RETURNING *", [b.name, slugify(b.name)]);
  await audit(pool, req.user!.id, "category.create", "category", rows[0].id, { name: b.name });
  await invalidate(KEY);
  res.status(201).json({ data: rows[0] });
}));
adminCategoriesRouter.patch("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(body, req.body);
  const { rows } = await pool.query("UPDATE categories SET name=$2,slug=$3 WHERE id=$1 RETURNING *", [id, b.name, slugify(b.name)]);
  if (!rows[0]) throw notFound("Category");
  await audit(pool, req.user!.id, "category.update", "category", id, { name: b.name });
  await invalidate(KEY);
  res.json({ data: rows[0] });
}));
adminCategoriesRouter.delete("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const r = await pool.query("DELETE FROM categories WHERE id=$1", [id]);
  if (!r.rowCount) throw notFound("Category");
  await audit(pool, req.user!.id, "category.delete", "category", id);
  await invalidate(KEY);
  res.status(204).end();
}));
