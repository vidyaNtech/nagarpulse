import { promises as fs } from "fs";
import path from "path";

const GLOBAL_STORE_KEY = "__nagarPulseSharedStoreV1";

interface GlobalStoreBag {
  blobs: Record<string, unknown>;
  locks: Record<string, Promise<void>>;
}

function getGlobalBag(): GlobalStoreBag {
  const g = globalThis as unknown as Record<string, GlobalStoreBag | undefined>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = { blobs: {}, locks: {} };
  }
  return g[GLOBAL_STORE_KEY]!;
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.KV_REST_API_URL ??
    ""
  ).trim().replace(/\/+$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.KV_REST_API_TOKEN ??
    ""
  ).trim();
  if (url && token) return { url, token };
  return null;
}

function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (url && serviceKey) return { url, serviceKey };
  return null;
}

async function readFromRemote(key: string): Promise<unknown | null> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      const res = await fetch(`${upstash.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${upstash.token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: unknown };
        if (typeof json.result === "string") {
          return JSON.parse(json.result) as unknown;
        }
        if (json.result !== null && json.result !== undefined) {
          return json.result;
        }
      }
    } catch {
      // fall through to local file/memory
    }
  }

  const supabase = getSupabaseConfig();
  if (supabase) {
    try {
      const res = await fetch(
        `${supabase.url}/rest/v1/nagarpulse_kv?key=eq.${encodeURIComponent(key)}&select=value`,
        {
          headers: {
            apikey: supabase.serviceKey,
            Authorization: `Bearer ${supabase.serviceKey}`,
          },
          cache: "no-store",
        },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ value?: unknown }>;
        if (Array.isArray(rows) && rows[0]?.value !== undefined) {
          return rows[0].value;
        }
      }
    } catch {
      // fall through
    }
  }

  return null;
}

async function writeToRemote(key: string, value: unknown): Promise<void> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      await fetch(`${upstash.url}/set/${encodeURIComponent(key)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstash.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(JSON.stringify(value)),
        cache: "no-store",
      });
    } catch {
      // fall through
    }
  }

  const supabase = getSupabaseConfig();
  if (supabase) {
    try {
      await fetch(`${supabase.url}/rest/v1/nagarpulse_kv`, {
        method: "POST",
        headers: {
          apikey: supabase.serviceKey,
          Authorization: `Bearer ${supabase.serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
        cache: "no-store",
      });
    } catch {
      // ignore if Supabase table is unavailable
    }
  }
}

function getCandidateDirs(): string[] {
  return [
    path.join(process.cwd(), ".nagarpulse-data"),
    path.join("/tmp", "nagarpulse-data"),
  ];
}

async function readFromDisk(key: string): Promise<unknown | null> {
  const safeName = `${key.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`;
  for (const dir of getCandidateDirs()) {
    try {
      const raw = await fs.readFile(path.join(dir, safeName), "utf8");
      return JSON.parse(raw) as unknown;
    } catch {
      // try next dir
    }
  }
  return null;
}

async function writeToDisk(key: string, value: unknown): Promise<void> {
  const safeName = `${key.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`;
  const serialized = JSON.stringify(value);
  for (const dir of getCandidateDirs()) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, safeName), serialized, "utf8");
      return;
    } catch {
      // try next writable location (e.g. /tmp on serverless)
    }
  }
}

export async function readSharedBlob<T>(key: string, fallback: () => T): Promise<T> {
  const bag = getGlobalBag();

  const remote = await readFromRemote(key);
  if (remote !== null && remote !== undefined) {
    bag.blobs[key] = remote;
    return remote as T;
  }

  if (bag.blobs[key] !== undefined) {
    return bag.blobs[key] as T;
  }

  const disk = await readFromDisk(key);
  if (disk !== null && disk !== undefined) {
    bag.blobs[key] = disk;
    return disk as T;
  }

  const initial = fallback();
  bag.blobs[key] = initial;
  return initial;
}

export async function writeSharedBlob<T>(key: string, value: T): Promise<T> {
  const bag = getGlobalBag();
  bag.blobs[key] = value;
  await Promise.all([writeToDisk(key, value), writeToRemote(key, value)]);
  return value;
}

export async function mutateSharedBlob<T>(
  key: string,
  fallback: () => T,
  mutator: (current: T) => T,
): Promise<T> {
  const bag = getGlobalBag();
  const prev = bag.locks[key] ?? Promise.resolve();
  let result!: T;
  const run = prev
    .catch(() => {})
    .then(async () => {
      const current = await readSharedBlob<T>(key, fallback);
      const next = mutator(current);
      result = await writeSharedBlob<T>(key, next);
    });
  bag.locks[key] = run.catch(() => {});
  await run;
  return result;
}
