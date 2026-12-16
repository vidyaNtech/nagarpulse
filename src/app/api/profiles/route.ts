import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

export interface ProfileRecord {
  phone: string;
  name?: string;
  district?: string;
  ward?: string;
  password?: string;
  role?: string;
  [key: string]: unknown;
}

const DATA_DIR = path.join(process.cwd(), "data");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch {
    // already exists
  }
}

async function loadProfiles(): Promise<ProfileRecord[]> {
  try {
    const raw = await fs.readFile(PROFILES_FILE, "utf8");
    const parsed = JSON.parse(raw) as ProfileRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveProfiles(profiles: ProfileRecord[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(PROFILES_FILE, JSON.stringify(profiles, null, 2), "utf8");
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get("phone");
    if (!phone) {
      return NextResponse.json({ error: "phone query param required" }, { status: 400 });
    }
    const profiles = await loadProfiles();
    const found = profiles.find((p) => p.phone === phone);
    if (!found) {
      return NextResponse.json({ profile: null }, { status: 404 });
    }
    return NextResponse.json({ profile: found });
  } catch (err) {
    console.error("[GET /api/profiles]", err);
    return NextResponse.json({ error: "Failed to load profiles" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ProfileRecord;
    if (!body || !body.phone) {
      return NextResponse.json({ error: "phone is required" }, { status: 400 });
    }
    const profiles = await loadProfiles();
    const idx = profiles.findIndex((p) => p.phone === body.phone);
    const updatedProfile: ProfileRecord = { ...body, updatedAt: new Date().toISOString() } as ProfileRecord & { updatedAt: string };
    if (idx >= 0) {
      profiles[idx] = { ...profiles[idx], ...updatedProfile };
    } else {
      profiles.push(updatedProfile);
    }
    await saveProfiles(profiles);
    return NextResponse.json({ profile: idx >= 0 ? profiles[idx] : updatedProfile });
  } catch (err) {
    console.error("[POST /api/profiles]", err);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }
}
