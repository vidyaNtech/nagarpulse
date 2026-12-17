import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { MapPin, Subordinate } from "@/lib/mockData";
import { getRedisClient, redisGet, redisSet } from "@/lib/redis";

// ── Redis keys ────────────────────────────────────────────────────────────────
const REDIS_ISSUES_KEY       = "nagarpulse:issues";
const REDIS_OFFICERS_KEY     = "nagarpulse:ward_officers";
const REDIS_PROFILES_KEY     = "nagarpulse:profiles";

// ── File-based fallback (used when REDIS_URL is not set) ──────────────────────
const DATA_DIR    = path.join(process.cwd(), "data");
const ISSUES_FILE = path.join(DATA_DIR, "issues.json");

async function ensureDataDir() {
  try { await fs.mkdir(DATA_DIR, { recursive: true }); } catch { /* exists */ }
}

async function fileReadIssues(): Promise<MapPin[]> {
  try {
    const raw = await fs.readFile(ISSUES_FILE, "utf8");
    const parsed = JSON.parse(raw) as MapPin[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function fileWriteIssues(issues: MapPin[]): Promise<void> {
  try {
    await ensureDataDir();
    await fs.writeFile(ISSUES_FILE, JSON.stringify(issues, null, 2), "utf8");
  } catch { /* non-fatal */ }
}

// ── In-memory fallback store (single-process, cleared on restart) ─────────────
let memStore: Map<string, MapPin> | null = null;
let memSubordinates: Subordinate[] | null = null;
let memInitPromise: Promise<void> | null = null;

async function initMemStore(): Promise<void> {
  if (memStore !== null) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require("@/lib/issueStore") as { ALL_DEFAULT_SUBORDINATES?: Subordinate[] };
  memSubordinates = mod.ALL_DEFAULT_SUBORDINATES ?? [];
  memStore = new Map<string, MapPin>();
  const persisted = await fileReadIssues();
  for (const p of persisted) { if (p.id) memStore.set(p.id, p); }
}

async function getMemStore(): Promise<Map<string, MapPin>> {
  if (!memStore) {
    if (!memInitPromise) memInitPromise = initMemStore();
    await memInitPromise;
    memInitPromise = null;
  }
  return memStore!;
}

// ── Ward officers: load once from issueStore, cache in Redis ──────────────────
async function getWardOfficers(): Promise<Subordinate[]> {
  const redis = await getRedisClient();

  if (redis) {
    // Try Redis cache first
    const cached = await redisGet<Subordinate[]>(REDIS_OFFICERS_KEY);
    if (cached && cached.length > 0) return cached;
  }

  // Load from issueStore module (server-side only)
  if (!memSubordinates) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("@/lib/issueStore") as { ALL_DEFAULT_SUBORDINATES?: Subordinate[] };
      memSubordinates = mod.ALL_DEFAULT_SUBORDINATES ?? [];
    } catch { memSubordinates = []; }
  }

  if (redis && memSubordinates.length > 0) {
    await redisSet(REDIS_OFFICERS_KEY, memSubordinates);
  }
  return memSubordinates ?? [];
}

// ── Shared read/write helpers (Redis → file → memory) ────────────────────────

async function readAllIssues(): Promise<{ issues: MapPin[]; storage: "redis" | "memory" }> {
  const redis = await getRedisClient();

  if (redis) {
    const stored = await redisGet<MapPin[]>(REDIS_ISSUES_KEY);
    return { issues: stored ?? [], storage: "redis" };
  }

  const s = await getMemStore();
  return { issues: Array.from(s.values()), storage: "memory" };
}

async function writeAllIssues(issues: MapPin[]): Promise<void> {
  const redis = await getRedisClient();
  if (redis) {
    await redisSet(REDIS_ISSUES_KEY, issues);
  } else {
    const s = await getMemStore();
    s.clear();
    for (const i of issues) { if (i.id) s.set(i.id, i); }
    await fileWriteIssues(issues);
  }
}

// ── Route Handlers ────────────────────────────────────────────────────────────

export async function GET() {
  try {
    const [{ issues, storage }, wardOfficers, profiles] = await Promise.all([
      readAllIssues(),
      getWardOfficers(),
      redisGet<Record<string, unknown>[]>(REDIS_PROFILES_KEY).then((r) => r ?? []),
    ]);

    return NextResponse.json({ issues, wardOfficers, profiles, storage });
  } catch (err) {
    console.error("[GET /api/issues]", err);
    return NextResponse.json({ error: "Failed to load issues" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as MapPin;
    if (!body?.id) {
      return NextResponse.json({ error: "Issue id is required" }, { status: 400 });
    }

    const { issues } = await readAllIssues();
    const now = new Date().toISOString();
    const incoming: MapPin = { ...body, updatedAt: now };

    const idx = issues.findIndex((i) => i.id === incoming.id);
    if (idx >= 0) {
      issues[idx] = incoming;          // upsert
    } else {
      issues.unshift(incoming);        // newest first
    }

    await writeAllIssues(issues);
    return NextResponse.json(incoming, { status: 201 });
  } catch (err) {
    console.error("[POST /api/issues]", err);
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MapPin> & {
      id?: string;
      action?: string;
      // Ward officer upsert
      wardOfficer?: Subordinate;
      // Profile upsert
      profile?: Record<string, unknown>;
    };

    // ── Action: clear_all ──────────────────────────────────────────────────
    if (body.action === "clear_all") {
      await writeAllIssues([]);
      const redis = await getRedisClient();
      if (redis) await redisSet(REDIS_PROFILES_KEY, []);
      return NextResponse.json({ ok: true, cleared: true });
    }

    // ── Action: upsert ward officer ────────────────────────────────────────
    if (body.action === "upsert_officer" && body.wardOfficer) {
      const officer = body.wardOfficer;
      const officers = await getWardOfficers();
      const idx = officers.findIndex(
        (o) => o.wardId === officer.wardId || o.empId === officer.empId,
      );
      if (idx >= 0) officers[idx] = { ...officers[idx], ...officer };
      else officers.push(officer);
      await redisSet(REDIS_OFFICERS_KEY, officers);
      memSubordinates = officers;
      return NextResponse.json({ ok: true, officer: idx >= 0 ? officers[idx] : officer });
    }

    // ── Action: upsert profile ─────────────────────────────────────────────
    if (body.action === "upsert_profile" && body.profile) {
      const profile = body.profile as Record<string, unknown> & { phone?: string };
      if (!profile.phone) {
        return NextResponse.json({ error: "phone required for profile upsert" }, { status: 400 });
      }
      const redis = await getRedisClient();
      const profiles = redis
        ? (await redisGet<Record<string, unknown>[]>(REDIS_PROFILES_KEY) ?? [])
        : [];
      const pIdx = profiles.findIndex((p) => p.phone === profile.phone);
      const updated = { ...profile, updatedAt: new Date().toISOString() };
      if (pIdx >= 0) profiles[pIdx] = { ...profiles[pIdx], ...updated };
      else profiles.push(updated);
      if (redis) await redisSet(REDIS_PROFILES_KEY, profiles);
      return NextResponse.json({ ok: true, profile: updated });
    }

    // ── Default: update an issue ───────────────────────────────────────────
    if (!body.id) {
      return NextResponse.json({ error: "id or action required" }, { status: 400 });
    }

    const { issues } = await readAllIssues();
    const idx = issues.findIndex((i) => i.id === body.id);
    const now = new Date().toISOString();

    if (idx < 0) {
      // Not found — treat as upsert
      const issue: MapPin = { ...body, updatedAt: now } as MapPin;
      issues.unshift(issue);
      await writeAllIssues(issues);
      return NextResponse.json(issue);
    }

    const existing = issues[idx];
    // Last-write-wins: only apply if incoming is newer than what we have
    const existingTime = existing.updatedAt
      ? new Date(existing.updatedAt).getTime() : 0;
    const incomingTime = body.updatedAt
      ? new Date(body.updatedAt).getTime() : Date.now();

    if (incomingTime < existingTime) {
      // Server has a newer version — return it without writing
      return NextResponse.json(existing);
    }

    const merged: MapPin = { ...existing, ...body, updatedAt: now };
    issues[idx] = merged;
    await writeAllIssues(issues);
    return NextResponse.json(merged);
  } catch (err) {
    console.error("[PATCH /api/issues]", err);
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}
