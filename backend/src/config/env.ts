import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { z } from "zod";

// Project root = three levels above this file, for both backend/src/config (tsx) and backend/dist/config (built).
// The single root .env is the only source of configuration, whatever directory the command is run from.
// Variables already present in the real environment (Docker, CI, hosting) take precedence; dotenv never overrides them.
export const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const ENV_FILE = path.join(PROJECT_ROOT, ".env");
dotenv.config({ path: ENV_FILE, quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  PAYMENT_PROVIDER: z.enum(["sandbox"]).default("sandbox"),
  MIGRATIONS_DIR: z.string().default(path.join(PROJECT_ROOT, "database", "migrations")),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Names only: never print values, they may be secrets.
  console.error("Invalid environment:", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  console.error(`Expected configuration file: ${ENV_FILE} (${fs.existsSync(ENV_FILE) ? "found" : "NOT FOUND. On Windows check it isn't named .env.txt"})`);
  process.exit(1);
}
export const env = parsed.data;
export const corsOrigins = env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
