import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { MapPin, Subordinate } from "@/lib/mockData";

// ── Shared server-side singleton ──────────────────────────────────────────────
// Module-level store that persists across requests within the same Node.js
// process. Seeded on first access from data/issues.json (if it exists).

const DATA_DIR = path.join(process.cwd(), "data");
const ISSUES_FILE = path.join(DATA_DIR, "issues.json");

// We lazy-import SEEDED_MOCK_ISSUES and ALL_DEFAULT_SUBORDINATES from
// issueStore at runtime to avoid circular imports with React context.
// The import is deferred behind a flag so it only runs once.

let store: Map<string, MapPin> | null = null;
let subordinates: Subordinate[] | null = null;
let initPromise: Promise<void> | null = null;

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch {
    // already exists
  }
}

async function persistToFile(issues: MapPin[]) {
  try {
    await ensureDataDir();
    await fs.writeFile(ISSUES_FILE, JSON.stringify(issues, null, 2), "utf8");
  } catch {
    // persist failures are non-fatal
  }
}

async function initStore(): Promise<void> {
  if (store !== null) return;

  // Dynamically require the seed data (server-side only, no React context)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const issueStoreMod = require("@/lib/issueStore") as {
    SEEDED_MOCK_ISSUES: MapPin[];
    ALL_DEFAULT_SUBORDINATES?: Subordinate[];
  };
  const seedIssues: MapPin[] = issueStoreMod.SEEDED_MOCK_ISSUES ?? [];
  subordinates = issueStoreMod.ALL_DEFAULT_SUBORDINATES ?? [];

  // Start from seed
  const seedMap = new Map<string, MapPin>(seedIssues.map((i) => [i.id, i]));

  // Overlay with persisted file data (file wins for same id if updatedAt newer)
  try {
    const raw = await fs.readFile(ISSUES_FILE, "utf8");
    const persisted = JSON.parse(raw) as MapPin[];
    if (Array.isArray(persisted)) {
      for (const pi of persisted) {
        if (!pi.id) continue;
        const existing = seedMap.get(pi.id);
        if (!existing) {
          seedMap.set(pi.id, pi);
        } else {
          // updatedAt wins
          const existingTime = existing.updatedAt
            ? new Date(existing.updatedAt).getTime()
            : new Date(existing.reportedAt).getTime();
          const piTime = pi.updatedAt
            ? new Date(pi.updatedAt).getTime()
            : new Date(pi.reportedAt).getTime();
          if (piTime >= existingTime) {
            seedMap.set(pi.id, pi);
          }
        }
      }
    }
  } catch {
    // file doesn't exist yet — that's fine
  }

  store = seedMap;
}

function getStore(): Map<string, MapPin> {
  if (!store) throw new Error("Store not initialized");
  return store;
}

async function withStore(): Promise<Map<string, MapPin>> {
  if (!store) {
    if (!initPromise) initPromise = initStore();
    await initPromise;
    initPromise = null;
  }
  return getStore();
}

// ── Route Handlers ────────────────────────────────────────────────────────────

export async function GET() {
  try {
    const s = await withStore();
    const issues = Array.from(s.values());
    return NextResponse.json({ issues, wardOfficers: subordinates ?? [] });
  } catch (err) {
    console.error("[GET /api/issues]", err);
    return NextResponse.json({ error: "Failed to load issues" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as MapPin;
    if (!body || !body.id) {
      return NextResponse.json({ error: "Issue id is required" }, { status: 400 });
    }
    const s = await withStore();
    const now = new Date().toISOString();
    const issue: MapPin = { ...body, updatedAt: now };
    s.set(issue.id, issue);
    await persistToFile(Array.from(s.values()));
    return NextResponse.json(issue, { status: 201 });
  } catch (err) {
    console.error("[POST /api/issues]", err);
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MapPin> & { id: string };
    if (!body || !body.id) {
      return NextResponse.json({ error: "Issue id is required for PATCH" }, { status: 400 });
    }
    const s = await withStore();
    const existing = s.get(body.id);
    if (!existing) {
      // If not in store yet, treat as upsert
      const now = new Date().toISOString();
      const issue: MapPin = { ...body, updatedAt: now } as MapPin;
      s.set(issue.id, issue);
      await persistToFile(Array.from(s.values()));
      return NextResponse.json(issue);
    }
    // Merge: latest updatedAt wins
    const existingTime = existing.updatedAt
      ? new Date(existing.updatedAt).getTime()
      : 0;
    const incomingTime = body.updatedAt
      ? new Date(body.updatedAt).getTime()
      : Date.now();
    if (incomingTime < existingTime) {
      // Server has a newer version — return server's version
      return NextResponse.json(existing);
    }
    const now = new Date().toISOString();
    const merged: MapPin = { ...existing, ...body, updatedAt: now };
    s.set(merged.id, merged);
    await persistToFile(Array.from(s.values()));
    return NextResponse.json(merged);
  } catch (err) {
    console.error("[PATCH /api/issues]", err);
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}
