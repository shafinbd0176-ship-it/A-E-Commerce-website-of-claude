import { Router } from "express";
import { z } from "zod";
import { invalidate } from "../../cache/redis";
import { pool, tx } from "../../database/pool";
import { adminOnly } from "../../middleware/auth";
import { audit } from "../../middleware/audit";
import { notFound } from "../../utils/errors";
import { asyncHandler, parse, slugify, uuid } from "../../utils/http";
import { listProducts, listQuery } from "./routes";

export const adminProductsRouter = Router();
adminProductsRouter.use(adminOnly);

const image = z.object({ url: z.string().url().max(500).refine((u) => /^https?:\/\//.test(u), "Use an http(s) URL."), alt: z.string().max(200).default("") });
const base = z.object({
  sku: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1, "Enter a product name.").max(120),
  description: z.string().trim().max(5000).default(""),
  categoryId: z.string().uuid().nullable().default(null),
  priceCents: z.number().int().min(0, "Price can't be negative."),
  stock: z.number().int().min(0).max(100000).default(0),
  condition: z.enum(["refurbished", "rebuilt", "upcycled"]).default("rebuilt"),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  featured: z.boolean().default(false),
  sourceComponent: z.string().trim().max(200).nullable().default(null),
  rebuildStory: z.string().trim().max(5000).nullable().default(null),
  specs: z.record(z.string().max(200)).default({}),
  images: z.array(image).max(10).default([]),
});

adminProductsRouter.get("/", asyncHandler(async (req, res) => {
  const q = parse(listQuery.extend({ status: z.enum(["draft", "active", "archived"]).optional() }), req.query);
  res.json(await listProducts(q, false, q.status));
}));

// Full record for the edit form (the list endpoint omits category_id and images). Added for the admin panel.
adminProductsRouter.get("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const p = (await pool.query("SELECT * FROM products WHERE id=$1", [id])).rows[0];
  if (!p) throw notFound("Product");
  const images = (await pool.query("SELECT url,alt FROM product_images WHERE product_id=$1 ORDER BY position", [id])).rows;
  res.json({ data: { ...p, images } });
}));

async function setImages(c: { query: typeof pool.query }, id: string, images: z.infer<typeof image>[]) {
  await c.query("DELETE FROM product_images WHERE product_id=$1", [id]);
  for (const [i, im] of images.entries()) await c.query("INSERT INTO product_images (product_id,url,alt,position) VALUES ($1,$2,$3,$4)", [id, im.url, im.alt, i]);
}

adminProductsRouter.post("/", asyncHandler(async (req, res) => {
  const b = parse(base, req.body);
  const out = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO products (sku,slug,name,description,category_id,price_cents,stock,condition,status,featured,source_component,rebuild_story,specs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id,slug`,
      [b.sku, `${slugify(b.name)}-${b.sku.toLowerCase().replace(/[^a-z0-9]/g, "")}`, b.name, b.description, b.categoryId, b.priceCents, b.stock, b.condition, b.status, b.featured, b.sourceComponent, b.rebuildStory, b.specs]);
    await setImages(c, rows[0].id, b.images);
    await audit(c, req.user!.id, "product.create", "product", rows[0].id, { sku: b.sku, name: b.name });
    return rows[0];
  });
  await invalidate("categories:v1");
  res.status(201).json({ data: out });
}));

adminProductsRouter.patch("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id), b = parse(base.partial(), req.body);
  await tx(async (c) => {
    const cur = (await c.query("SELECT price_cents,stock,status FROM products WHERE id=$1 FOR UPDATE", [id])).rows[0];
    if (!cur) throw notFound("Product");
    const map: Record<string, string> = { sku: "sku", name: "name", description: "description", categoryId: "category_id", priceCents: "price_cents", stock: "stock", condition: "condition", status: "status", featured: "featured", sourceComponent: "source_component", rebuildStory: "rebuild_story", specs: "specs" };
    const sets: string[] = [], args: unknown[] = [id];
    for (const [k, col] of Object.entries(map)) if (k in b) { args.push((b as Record<string, unknown>)[k]); sets.push(`${col}=$${args.length}`); }
    if (sets.length) await c.query(`UPDATE products SET ${sets.join(",")}, updated_at=now() WHERE id=$1`, args);
    if (b.images) await setImages(c, id, b.images);
    await audit(c, req.user!.id, "product.update", "product", id,
      { changed: Object.keys(b), before: cur, ...(b.priceCents !== undefined && { newPriceCents: b.priceCents }), ...(b.stock !== undefined && { newStock: b.stock }) });
  });
  await invalidate("categories:v1");
  res.json({ ok: true });
}));

// Products are archived rather than deleted so past orders keep their history.
adminProductsRouter.delete("/:id", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const r = await pool.query("UPDATE products SET status='archived', updated_at=now() WHERE id=$1", [id]);
  if (!r.rowCount) throw notFound("Product");
  await pool.query("DELETE FROM cart_items WHERE product_id=$1", [id]);
  await audit(pool, req.user!.id, "product.archive", "product", id);
  await invalidate("categories:v1");
  res.status(204).end();
}));

adminProductsRouter.post("/:id/stock", asyncHandler(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const b = parse(z.object({ delta: z.number().int().min(-100000).max(100000), reason: z.string().trim().max(200).default("") }), req.body);
  const { rows } = await pool.query("UPDATE products SET stock=stock+$2, updated_at=now() WHERE id=$1 AND stock+$2>=0 RETURNING stock", [id, b.delta]);
  if (!rows[0]) throw notFound("Product with enough stock for that adjustment");
  await audit(pool, req.user!.id, "inventory.adjust", "product", id, b);
  res.json({ data: rows[0] });
}));
