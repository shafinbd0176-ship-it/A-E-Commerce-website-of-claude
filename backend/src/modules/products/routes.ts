import { Router } from "express";
import { z } from "zod";
import { pool } from "../../database/pool";
import { notFound } from "../../utils/errors";
import { asyncHandler, pageMeta, paging, parse } from "../../utils/http";

export const productsRouter = Router();

const listQuery = paging.extend({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(), // category slug
  condition: z.enum(["refurbished", "rebuilt", "upcycled"]).optional(),
  minPrice: z.coerce.number().int().min(0).optional(), // cents
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z.enum(["true", "false"]).optional(),
  featured: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "name"]).default("newest"),
});
const SORT = { newest: "p.created_at DESC", price_asc: "p.price_cents ASC", price_desc: "p.price_cents DESC", name: "p.name ASC" };

export const PRODUCT_SELECT = `p.id,p.sku,p.slug,p.name,p.description,p.price_cents,p.stock,p.condition,p.status,p.featured,
  p.source_component,p.rebuild_story,p.specs,p.updated_at,c.name AS category,c.slug AS category_slug,
  (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY position LIMIT 1) AS image_url,
  (SELECT round(avg(rating),1)::float FROM reviews r WHERE r.product_id=p.id AND r.status='visible') AS rating_avg,
  (SELECT count(*)::int FROM reviews r WHERE r.product_id=p.id AND r.status='visible') AS rating_count`;

/** Builds a parameterised WHERE clause. User input only ever reaches the database as parameters. */
export function productFilters(q: z.infer<typeof listQuery>, publicOnly: boolean, extra?: { status?: string }) {
  const where: string[] = [], args: unknown[] = [];
  const add = (sql: string, v: unknown) => { args.push(v); where.push(sql.replaceAll("?", `$${args.length}`)); };
  if (publicOnly) where.push("p.status='active'"); else if (extra?.status) add("p.status=?", extra.status);
  if (q.q) add("(p.name ILIKE ? OR p.description ILIKE ? OR p.sku ILIKE ?)", `%${q.q.replace(/[%_]/g, "")}%`);
  if (q.category) add("c.slug=?", q.category);
  if (q.condition) add("p.condition=?", q.condition);
  if (q.minPrice !== undefined) add("p.price_cents>=?", q.minPrice);
  if (q.maxPrice !== undefined) add("p.price_cents<=?", q.maxPrice);
  if (q.inStock === "true") where.push("p.stock>0");
  if (q.featured === "true") where.push("p.featured");
  return { sql: where.length ? "WHERE " + where.join(" AND ") : "", args };
}

export async function listProducts(q: z.infer<typeof listQuery>, publicOnly: boolean, status?: string) {
  const f = productFilters(q, publicOnly, { status });
  const from = `FROM products p LEFT JOIN categories c ON c.id=p.category_id ${f.sql}`;
  const total = (await pool.query(`SELECT count(*)::int AS n ${from}`, f.args)).rows[0].n;
  const rows = (await pool.query(
    `SELECT ${PRODUCT_SELECT} ${from} ORDER BY ${SORT[q.sort]}, p.id LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`, f.args)).rows;
  return { data: rows, meta: pageMeta(q.page, q.pageSize, total) };
}

productsRouter.get("/", asyncHandler(async (req, res) => {
  res.json(await listProducts(parse(listQuery, req.query), true));
}));

productsRouter.get("/:slug", asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${PRODUCT_SELECT} FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.slug=$1 AND p.status='active'`, [req.params.slug]);
  if (!rows[0]) throw notFound("Product");
  const [images, reviews, related] = await Promise.all([
    pool.query("SELECT url,alt FROM product_images WHERE product_id=$1 ORDER BY position", [rows[0].id]),
    pool.query(`SELECT r.id,r.rating,r.body,r.created_at,u.name AS author FROM reviews r JOIN users u ON u.id=r.user_id
                WHERE r.product_id=$1 AND r.status='visible' ORDER BY r.created_at DESC LIMIT 50`, [rows[0].id]),
    pool.query(`SELECT ${PRODUCT_SELECT} FROM products p LEFT JOIN categories c ON c.id=p.category_id
                WHERE p.status='active' AND p.id<>$1 AND p.category_id=(SELECT category_id FROM products WHERE id=$1) LIMIT 4`, [rows[0].id]),
  ]);
  res.json({ data: { ...rows[0], images: images.rows, reviews: reviews.rows, related: related.rows } });
}));
export { listQuery };
