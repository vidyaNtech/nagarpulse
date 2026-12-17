import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { getRedisClient, redisGet, redisSet } from "@/lib/redis";

export interface ProfileRecord {
  phone: string;
  name?: string;
  district?: string;
  ward?: string;
  password?: string;
  role?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

const REDIS_PROFILES_KEY = "nagarpulse:profiles";

// File fallback
const DATA_DIR      = path.join(process.cwd(), "data");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");

async function fileReadProfiles(): Promise<ProfileRecord[]> {
  try {
    const raw = await fs.readFile(PROFILES_FILE, "utf8");
    const p = JSON.parse(raw) as ProfileRecord[];
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}

async function fileWriteProfiles(profiles: ProfileRecord[]): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(PROFILES_FILE, JSON.stringify(profiles, null, 2), "utf8");
  } catch { /* non-fatal */ }
}

async function loadProfiles(): Promise<ProfileRecord[]> {
  const redis = await getRedisClient();
  if (redis) {
    return (await redisGet<ProfileRecord[]>(REDIS_PROFILES_KEY)) ?? [];
  }
  return fileReadProfiles();
}

async function saveProfiles(profiles: ProfileRecord[]): Promise<void> {
  const redis = await getRedisClient();
  if (redis) {
    await redisSet(REDIS_PROFILES_KEY, profiles);
  } else {
    await fileWriteProfiles(profiles);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get("phone");
    if (!phone) {
      // Return all profiles when no phone is specified (used by /api/issues GET)
      const profiles = await loadProfiles();
      return NextResponse.json({ profiles });
    }
    const profiles = await loadProfiles();
    const found = profiles.find((p) => p.phone === phone);
    if (!found) return NextResponse.json({ profile: null }, { status: 404 });
    return NextResponse.json({ profile: found });
  } catch (err) {
    console.error("[GET /api/profiles]", err);
    return NextResponse.json({ error: "Failed to load profiles" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ProfileRecord;
    if (!body?.phone) {
      return NextResponse.json({ error: "phone is required" }, { status: 400 });
    }
    const profiles = await loadProfiles();
    const idx = profiles.findIndex((p) => p.phone === body.phone);
    const updated: ProfileRecord = { ...body, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      profiles[idx] = { ...profiles[idx], ...updated };
    } else {
      profiles.push(updated);
    }
    await saveProfiles(profiles);
    return NextResponse.json({ profile: idx >= 0 ? profiles[idx] : updated });
  } catch (err) {
    console.error("[POST /api/profiles]", err);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }
}
