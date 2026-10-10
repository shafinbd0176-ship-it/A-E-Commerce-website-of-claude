import { Router } from "express";
import { z } from "zod";
import { pool, tx } from "../../database/pool";
import { authenticate } from "../../middleware/auth";
import { notFound } from "../../utils/errors";
import { asyncHandler, parse, uuid } from "../../utils/http";

export const addressSchema = z.object({
  fullName: z.string().trim().min(1, "Enter a name.").max(100),
  phone: z.string().trim().min(5, "Enter a phone number.").max(30),
  line1: z.string().trim().min(1, "Enter an address.").max(200),
  city: z.string().trim().min(1, "Enter a city.").max(100),
  region: z.string().trim().max(100).nullable().default(null),
  postalCode: z.string().trim().min(1, "Enter a postal code.").max(20),
  notes: z.string().trim().max(300).nullable().default(null),
  isDefault: z.boolean().default(false),
});
export const addressesRouter = Router();
addressesRouter.use(authenticate);

addressesRouter.get("/", asyncHandler(async (req, res) => {
  res.json({ data: (await pool.query("SELECT * FROM addresses WHERE user_id=$1 ORDER BY is_default DESC, created_at DESC", [req.user!.id])).rows });
}));
addressesRouter.post("/", asyncHandler(async (req, res) => {
  const b = parse(addressSchema, req.body);
  const row = await tx(async (c) => {
    if (b.isDefault) await c.query("UPDATE addresses SET is_default=false WHERE user_id=$1", [req.user!.id]);
    return (await c.query(
      `INSERT INTO addresses (user_id,full_name,phone,line1,city,region,postal_code,notes,is_default) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user!.id, b.fullName, b.phone, b.line1, b.city, b.region, b.postalCode, b.notes, b.isDefault])).rows[0];
  });
  res.status(201).json({ data: row });
}));
addressesRouter.delete("/:id", asyncHandler(async (req, res) => {
  const r = await pool.query("DELETE FROM addresses WHERE id=$1 AND user_id=$2", [parse(uuid, req.params.id), req.user!.id]);
  if (!r.rowCount) throw notFound("Address");
  res.status(204).end();
}));
