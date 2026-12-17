import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { redisSet, getRedisClient } from "@/lib/redis";

const DATA_DIR    = path.join(process.cwd(), "data");
const ISSUES_FILE = path.join(DATA_DIR, "issues.json");

// POST /api/issues/reset — wipes all issues from Redis (and file fallback)
export async function POST() {
  try {
    const redis = await getRedisClient();
    if (redis) {
      await redisSet("nagarpulse:issues", []);
    } else {
      // File fallback
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(ISSUES_FILE, "[]", "utf8");
    }
    return NextResponse.json({ ok: true, message: "All issues cleared." });
  } catch (err) {
    console.error("[POST /api/issues/reset]", err);
    return NextResponse.json({ ok: false, error: "Failed to reset issues." }, { status: 500 });
  }
}
