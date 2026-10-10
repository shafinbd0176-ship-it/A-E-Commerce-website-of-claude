import fs from "fs";
import path from "path";
import { env } from "../config/env";
import { describeDbError } from "./diagnostics";
import { pool } from "./pool";

export async function migrate(): Promise<string[]> {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const files = fs.readdirSync(env.MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query(fs.readFileSync(path.join(env.MIGRATIONS_DIR, f), "utf8"));
      await c.query("INSERT INTO schema_migrations(name) VALUES ($1)", [f]);
      await c.query("COMMIT");
      applied.push(f);
    } catch (e) {
      await c.query("ROLLBACK").catch(() => undefined);
      (e as { migrationFile?: string }).migrationFile = f;
      throw e;
    } finally {
      c.release();
    }
  }
  return applied;
}

if (require.main === module) {
  migrate()
    .then((a) => console.log(a.length ? `Applied: ${a.join(", ")}` : "Database is up to date."))
    .catch((e) => { console.error(describeDbError(e, "Migration failed")); process.exit(1); })
    .finally(() => pool.end());
}
