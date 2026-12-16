import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const ISSUES_FILE = path.join(DATA_DIR, "issues.json");

// POST /api/issues/reset — wipes the server-side issue store and persisted file
export async function POST() {
  try {
    // Overwrite file with empty array
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(ISSUES_FILE, "[]", "utf8");

    // Clear the in-memory singleton via dynamic require
    // The module-level `store` will be re-initialized on next GET/POST as an empty map
    // We reset it by deleting the module from the require cache
    if (typeof require !== "undefined") {
      const storePath = require.resolve("@/lib/issueStore");
      if (require.cache[storePath]) {
        // Reset the store by clearing the module-level variable
        // We do this by re-requiring with the cache cleared
        delete require.cache[storePath];
      }
    }

    return NextResponse.json({ ok: true, message: "All issues cleared." });
  } catch (err) {
    console.error("[POST /api/issues/reset]", err);
    return NextResponse.json({ ok: false, error: "Failed to reset issues." }, { status: 500 });
  }
}
