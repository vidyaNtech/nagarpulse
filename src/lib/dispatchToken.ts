import { IssueCategory, IssuePriority, IssueSeverity, MapPin } from "./mockData";
import { extractWardNumber } from "./aiAnalyzer";

export interface DispatchTokenPayload {
  v: 1;
  ticketId: string;
  issueId?: string;
  title: string;
  category: IssueCategory;
  severity: IssueSeverity;
  priority: IssuePriority;
  districtId?: string;
  district: string;
  wardId?: string;
  ward: string;
  landmark: string;
  lat: number;
  lng: number;
  subordinateName: string;
  subordinateEmpId: string;
  subordinatePhone: string;
  authorityName?: string;
  authorityEmpId?: string;
  deadline: string;
  instructions?: string;
  lang?: "en" | "kn" | "hi";
  issuedAt: string;
  ts: number;
}

function utf8ToBase64Url(str: string): string {
  try {
    if (typeof TextEncoder !== "undefined") {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    return Buffer.from(str, "utf8").toString("base64url");
  } catch {
    return "";
  }
}

function base64UrlToUtf8(b64url: string): string | null {
  try {
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
    if (typeof TextDecoder !== "undefined" && typeof atob !== "undefined") {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(b64, "base64").toString("utf8");
  } catch {
    return null;
  }
}

/** Creates a deterministic, self-verifying URL-safe Base64 token that works across tabs, incognito & devices. */
export function createDispatchToken(
  payload: Omit<DispatchTokenPayload, "v" | "ts" | "issuedAt"> & { ts?: number; issuedAt?: string },
): string {
  const ts = payload.ts ?? Date.now();
  const issuedAt = payload.issuedAt ?? new Date(ts).toISOString();
  const full: DispatchTokenPayload = {
    v: 1,
    ...payload,
    issuedAt,
    ts,
  };
  const encoded = utf8ToBase64Url(JSON.stringify(full));
  return encoded ? `np_${encoded}` : `np_${ts.toString(36)}`;
}

/** Decodes & validates a self-contained `np_...` dispatch token against an optional URL ticket slug. */
export function parseDispatchToken(
  token: string,
  expectedTicketSlug?: string,
): DispatchTokenPayload | null {
  if (!token || !token.startsWith("np_")) return null;
  const raw = token.slice(3);
  if (!raw || raw.startsWith("demo_")) return null;

  const json = base64UrlToUtf8(raw);
  if (!json) return null;

  try {
    const parsed = JSON.parse(json) as Partial<DispatchTokenPayload>;
    if (
      !parsed ||
      typeof parsed.ticketId !== "string" ||
      !parsed.ticketId.trim() ||
      typeof parsed.ward !== "string" ||
      !parsed.ward.trim() ||
      typeof parsed.subordinateName !== "string" ||
      !parsed.subordinateName.trim() ||
      typeof parsed.subordinatePhone !== "string" ||
      !parsed.subordinatePhone.trim()
    ) {
      return null;
    }

    if (expectedTicketSlug) {
      const cleanParam = decodeURIComponent(expectedTicketSlug).replace(/^#/, "").trim().toLowerCase();
      const cleanTokenTicket = parsed.ticketId.replace(/^#/, "").trim().toLowerCase();
      if (cleanParam && cleanTokenTicket !== cleanParam) {
        return null;
      }
    }

    const parsedTs =
      typeof parsed.ts === "number" && Number.isFinite(parsed.ts)
        ? parsed.ts
        : typeof parsed.issuedAt === "string"
        ? new Date(parsed.issuedAt).getTime()
        : NaN;
    if (!Number.isFinite(parsedTs)) return null;

    // Reject expired tokens (> 90 days old) or bogus far-future timestamps (> 1 day ahead)
    if (Date.now() - parsedTs > 90 * 86_400_000 || parsedTs - Date.now() > 86_400_000) {
      return null;
    }

    const issuedAt =
      typeof parsed.issuedAt === "string" && parsed.issuedAt.trim()
        ? parsed.issuedAt
        : new Date(parsedTs).toISOString();

    return {
      v: 1,
      ticketId: parsed.ticketId,
      issueId: parsed.issueId,
      title: parsed.title || `${parsed.category ?? "civic"} Task at ${parsed.ward}`,
      category: parsed.category ?? "pothole",
      severity: parsed.severity ?? "high",
      priority: parsed.priority ?? "urgent",
      districtId: parsed.districtId,
      district: parsed.district || "Mysuru",
      wardId: parsed.wardId,
      ward: parsed.ward,
      landmark: parsed.landmark || parsed.ward,
      lat: typeof parsed.lat === "number" ? parsed.lat : 12.3098,
      lng: typeof parsed.lng === "number" ? parsed.lng : 76.6553,
      subordinateName: parsed.subordinateName,
      subordinateEmpId: parsed.subordinateEmpId || "WARD-JE",
      subordinatePhone: parsed.subordinatePhone,
      authorityName: parsed.authorityName,
      authorityEmpId: parsed.authorityEmpId,
      deadline: parsed.deadline || new Date(parsedTs + 3 * 86_400_000).toISOString().slice(0, 10),
      instructions: parsed.instructions,
      lang: parsed.lang,
      issuedAt,
      ts: parsedTs,
    };
  } catch {
    return null;
  }
}

/** Reconstructs a live MapPin from a valid self-contained token when opened in a fresh incognito/mobile device. */
export function buildIssueFromTokenPayload(p: DispatchTokenPayload): MapPin {
  return {
    id: p.issueId || `tok_${p.ticketId.replace(/[^a-zA-Z0-9]/g, "")}`,
    ticketId: p.ticketId.startsWith("#") ? p.ticketId : `#${p.ticketId}`,
    category: p.category,
    title: p.title,
    rootCause: "Field Dispatch Verification",
    landmark: p.landmark,
    severity: p.severity,
    priority: p.priority,
    status: "assigned",
    confirmations: 1,
    reportedBy: "Citizen Reporter",
    reportedAt: p.issuedAt,
    description: p.instructions || `${p.title} at ${p.landmark} (${p.ward}, ${p.district}).`,
    x: 400,
    y: 300,
    lat: p.lat,
    lng: p.lng,
    districtId: p.districtId,
    districtName: p.district,
    wardId: p.wardId,
    wardNumber: extractWardNumber(p.ward),
    wardName: p.ward,
    ward: p.ward,
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    assignedWard: p.ward,
    assignedTo: p.subordinateName,
    assignedToId: p.subordinateEmpId,
    assignedToMobile: p.subordinatePhone,
    assignedSubordinateId: p.subordinateEmpId,
    assignedSubordinateName: p.subordinateName,
    assignedSubordinatePhone: p.subordinatePhone,
    assignedAt: p.issuedAt,
    assignedBy: p.authorityName ?? "District Authority",
    assignedById: p.authorityEmpId,
    deadline: p.deadline,
    dispatchToken: createDispatchToken(p),
    dispatchNotes: p.instructions,
    dispatchedAt: p.issuedAt,
  };
}
