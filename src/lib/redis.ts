/**
 * Redis singleton for NagarPulse server-side persistence.
 *
 * Returns a connected `RedisClientType` when REDIS_URL (or STORAGE_URL) is
 * set, or `null` in local dev / when no Redis is configured — callers fall
 * back to the in-memory + file store automatically.
 */

import { createClient, type RedisClientType } from "redis";

let _client: RedisClientType | null = null;
let _connecting: Promise<RedisClientType | null> | null = null;

export async function getRedisClient(): Promise<RedisClientType | null> {
  // Already connected
  if (_client && _client.isOpen) return _client;

  // Connection in progress — wait for it
  if (_connecting) return _connecting;

  const redisUrl =
    process.env.REDIS_URL ||
    process.env.STORAGE_URL ||   // Vercel KV / Upstash sometimes uses this prefix
    "";

  if (!redisUrl) {
    // No Redis configured — signal caller to use the file/memory fallback
    return null;
  }

  _connecting = (async () => {
    try {
      const client = createClient({ url: redisUrl }) as RedisClientType;

      client.on("error", (err: unknown) => {
        console.error("[Redis] client error:", err);
      });

      await client.connect();
      _client = client;
      return client;
    } catch (err) {
      console.error("[Redis] failed to connect:", err);
      _client = null;
      return null;
    } finally {
      _connecting = null;
    }
  })();

  return _connecting;
}

// ── Typed helpers ─────────────────────────────────────────────────────────────

export async function redisGet<T>(key: string): Promise<T | null> {
  const client = await getRedisClient();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    if (raw == null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function redisSet(key: string, value: unknown): Promise<void> {
  const client = await getRedisClient();
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[Redis] set(${key}) failed:`, err);
  }
}
