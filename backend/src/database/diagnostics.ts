import { env } from "../config/env";

const HINTS: Record<string, string> = {
  ECONNREFUSED: "Nothing is accepting connections at that host and port. Check that PostgreSQL is running and the port is right.",
  ENOTFOUND: "The database host name could not be resolved.",
  ETIMEDOUT: "The connection timed out. Check the host, port and any firewall.",
  "28P01": "PostgreSQL rejected the password for that user.",
  "28000": "PostgreSQL does not allow that user to connect (role missing or pg_hba.conf rule).",
  "3D000": "That database does not exist. Create it first (CREATE DATABASE ...).",
  "42501": "That user lacks permission for the statement. Check ownership/grants on the database and schema.",
  "57P03": "PostgreSQL is still starting up. Try again in a moment.",
};

/** Where we are connecting, without ever including the password. */
function target(): string {
  try {
    const u = new URL(env.DATABASE_URL);
    return `${u.hostname}:${u.port || 5432}/${u.pathname.slice(1)} as user "${decodeURIComponent(u.username)}"`;
  } catch {
    return "DATABASE_URL (not a valid URL; special characters in the password must be percent-encoded, e.g. @ as %40)";
  }
}

/** Turns driver errors (including Node's AggregateError, which has an empty message) into something actionable. */
export function describeDbError(e: unknown, prefix: string): string {
  const err = e as { code?: string; message?: string; detail?: string; hint?: string; position?: string; migrationFile?: string; errors?: unknown[] };
  const parts = (err.errors?.length ? err.errors : [e]) as { code?: string; message?: string }[];
  const lines = [`${prefix}.`, `  Target: ${target()}`];
  if (err.migrationFile) lines.push(`  Migration file: ${err.migrationFile}`);
  const seen = new Set<string>();
  for (const p of parts) {
    const text = `${p.code ? `[${p.code}] ` : ""}${p.message || "(no message)"}`;
    if (seen.has(text)) continue;
    seen.add(text);
    lines.push(`  Error: ${text}`);
    const hint = p.code && HINTS[p.code];
    if (hint && !seen.has(hint)) { seen.add(hint); lines.push(`  Likely cause: ${hint}`); }
  }
  if (err.detail) lines.push(`  Detail: ${err.detail}`);
  if (err.hint) lines.push(`  Hint: ${err.hint}`);
  if (err.position) lines.push(`  SQL position: ${err.position}`);
  return lines.join("\n");
}
