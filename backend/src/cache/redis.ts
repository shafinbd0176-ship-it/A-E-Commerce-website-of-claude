import Redis from "ioredis";
import { env } from "../config/env";

// Redis is optional. Without REDIS_URL every cache call is a no-op and the app still works.
export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false })
  : null;
redis?.on("error", () => { /* surfaced through /api/admin/health */ });

export async function cached<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  if (redis) {
    try {
      const hit = await redis.get(key);
      if (hit) return JSON.parse(hit) as T;
    } catch { /* fall through to database */ }
  }
  const value = await load();
  if (redis) { try { await redis.set(key, JSON.stringify(value), "EX", ttlSec); } catch { /* ignore */ } }
  return value;
}
export async function invalidate(...keys: string[]) {
  if (!redis) return;
  try { await redis.del(...keys); } catch { /* ignore */ }
}
