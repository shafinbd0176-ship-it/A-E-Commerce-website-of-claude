import { env } from "./config/env";
import { createApp } from "./app";
import { migrate } from "./database/migrate";
import { describeDbError } from "./database/diagnostics";
import { pool } from "./database/pool";

async function main() {
  const applied = await migrate();
  if (applied.length) console.log(`Applied migrations: ${applied.join(", ")}`);
  const server = createApp().listen(env.PORT, () => console.log(`SecondLife API listening on :${env.PORT}`));
  const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
main().catch((e) => { console.error(describeDbError(e, "Failed to start")); process.exit(1); });
