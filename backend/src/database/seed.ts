// DEMO DATA ONLY. Products created here are flagged is_demo = true so they can be removed before launch.
import bcrypt from "bcryptjs";
import { pool } from "./pool";

const CATEGORIES = ["Motherboard pieces", "Rebuilt headsets", "PC components", "Desk tech"];
const PRODUCTS = [
  ["SL-DEMO-001", "Northbridge Desk Lamp", "Motherboard pieces", 8900, 5, "upcycled", true, "2008 ATX motherboard"],
  ["SL-DEMO-002", "Signal Headset", "Rebuilt headsets", 12900, 3, "rebuilt", true, "Salvaged studio headphones"],
  ["SL-DEMO-003", "Socket Clock", "PC components", 6400, 8, "upcycled", false, "LGA socket and cooler plate"],
  ["SL-DEMO-004", "Trace Coaster Set", "Motherboard pieces", 2800, 20, "upcycled", false, "Circuit board offcuts"],
  ["SL-DEMO-005", "Boombox Speaker", "Rebuilt headsets", 14900, 4, "rebuilt", true, "Headset drivers and a PSU case"],
  ["SL-DEMO-006", "Rebuilt Keyboard", "PC components", 11000, 6, "refurbished", false, "Mechanical keyboard, new switches"],
] as const;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const pw = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !pw || pw.length < 10) {
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (10+ characters) in .env before seeding.");
  }
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role) VALUES ($1,$2,'Store Admin','super_admin')
     ON CONFLICT (email) DO NOTHING`,
    [email, await bcrypt.hash(pw, 12)],
  );
  for (const c of CATEGORIES) {
    await pool.query("INSERT INTO categories (name, slug) VALUES ($1,$2) ON CONFLICT DO NOTHING", [c, slug(c)]);
  }
  for (const [sku, name, cat, price, stock, cond, feat, src] of PRODUCTS) {
    await pool.query(
      `INSERT INTO products (sku, slug, name, description, category_id, price_cents, stock, condition, status, featured, source_component, is_demo)
       VALUES ($1,$2,$3,'Demo product built from reclaimed electronics.',(SELECT id FROM categories WHERE name=$4),$5,$6,$7,'active',$8,$9,true)
       ON CONFLICT (sku) DO NOTHING`,
      [sku, slug(name), name, cat, price, stock, cond, feat, src],
    );
  }
  console.log("Seeded admin, categories and demo products.");
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => pool.end());
