import { Pool, PoolClient } from "pg";

export async function audit(db: Pool | PoolClient, actorId: string | null, action: string, entity: string, entityId: string | null, meta: object = {}) {
  await db.query("INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1,$2,$3,$4,$5)", [actorId, action, entity, entityId, JSON.stringify(meta)]);
}
