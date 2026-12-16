import { IssueCategory, MapPin } from "./mockData";
import { KARNATAKA_DISTRICTS, resolveDistrictFromLatLng, District, Ward } from "./karnatakaData";
import { analyzeCivicIssueWithAI, extractWardNumber } from "./aiAnalyzer";

export const CATEGORY_ICON_META: Record<IssueCategory, { icon: string; symbol: string }> = {
  pothole:     { icon: "AlertTriangle", symbol: "⚠" },
  traffic:     { icon: "Car",           symbol: "🚗" },
  streetlight: { icon: "Zap",           symbol: "💡" },
  waste:       { icon: "Trash2",        symbol: "🗑" },
  drainage:    { icon: "Droplets",      symbol: "💧" },
  flyover:     { icon: "Building2",     symbol: "🏗" },
};

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function normalizeToken(value?: string): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function findWardMatch(query: string, district?: District): { district: District; ward: Ward } | null {
  const q = normalizeToken(query);
  if (!q) return null;

  const pool = district ? [district] : KARNATAKA_DISTRICTS;
  for (const d of pool) {
    for (const w of d.wards) {
      const wn = normalizeToken(w.name);
      const shortName = wn.includes("•") ? wn.split("•")[1].trim() : wn;
      if (wn === q || shortName === q || wn.includes(q) || q.includes(shortName)) {
        return { district: d, ward: w };
      }
    }
  }
  return null;
}

export interface NormalizedLocation {
  districtId: string;
  districtName: string;
  wardId: string;
  wardName: string;
  wardLat: number;
  wardLng: number;
}

export function normalizeWardAndDistrict(input: {
  districtId?: string;
  districtName?: string;
  wardId?: string;
  wardName?: string;
  ward?: string;
  landmark?: string;
  lat?: number;
  lng?: number;
}): NormalizedLocation {
  const byDistId = KARNATAKA_DISTRICTS.find((d) => d.id === input.districtId);
  const byDistName = KARNATAKA_DISTRICTS.find(
    (d) => normalizeToken(d.name) === normalizeToken(input.districtName),
  );
  const scopedDist = byDistId ?? byDistName;

  if (scopedDist && input.wardId) {
    const wardById = scopedDist.wards.find((w) => w.id === input.wardId);
    if (wardById) {
      return {
        districtId: scopedDist.id,
        districtName: scopedDist.name,
        wardId: wardById.id,
        wardName: wardById.name,
        wardLat: wardById.lat,
        wardLng: wardById.lng,
      };
    }
  }

  const wardQuery = input.wardName || input.ward || "";
  const wardMatch = findWardMatch(wardQuery, scopedDist) ?? findWardMatch(wardQuery);
  if (wardMatch) {
    return {
      districtId: wardMatch.district.id,
      districtName: wardMatch.district.name,
      wardId: wardMatch.ward.id,
      wardName: wardMatch.ward.name,
      wardLat: wardMatch.ward.lat,
      wardLng: wardMatch.ward.lng,
    };
  }

  const landmarkMatch =
    findWardMatch(input.landmark ?? "", scopedDist) ?? findWardMatch(input.landmark ?? "");
  if (landmarkMatch) {
    return {
      districtId: landmarkMatch.district.id,
      districtName: landmarkMatch.district.name,
      wardId: landmarkMatch.ward.id,
      wardName: landmarkMatch.ward.name,
      wardLat: landmarkMatch.ward.lat,
      wardLng: landmarkMatch.ward.lng,
    };
  }

  if (typeof input.lat === "number" && typeof input.lng === "number" && isValidLatLng(input.lat, input.lng)) {
    const resolved = resolveDistrictFromLatLng(input.lat, input.lng);
    return {
      districtId: resolved.district.id,
      districtName: resolved.district.name,
      wardId: resolved.ward.id,
      wardName: resolved.ward.name,
      wardLat: resolved.ward.lat,
      wardLng: resolved.ward.lng,
    };
  }

  const fallbackDist = scopedDist ?? KARNATAKA_DISTRICTS.find((d) => d.id === "mysuru") ?? KARNATAKA_DISTRICTS[0];
  const fallbackWard =
    fallbackDist.wards.find((w) => w.id === "mys_03") ?? fallbackDist.wards[0];
  return {
    districtId: fallbackDist.id,
    districtName: fallbackDist.name,
    wardId: fallbackWard.id,
    wardName: fallbackWard.name,
    wardLat: fallbackWard.lat,
    wardLng: fallbackWard.lng,
  };
}

/**
 * Ensures valid [lat, lng] coordinates and prevents pins from stacking invisibly
 * at identical coordinates (such as multiple reports defaulting to a ward center).
 */
export function resolveNonOverlappingCoords(
  lat: number | null | undefined,
  lng: number | null | undefined,
  wardLat: number,
  wardLng: number,
  existingIssues: Pick<MapPin, "lat" | "lng">[],
  seed = 0,
): { lat: number; lng: number } {
  const baseLat = typeof lat === "number" && typeof lng === "number" && isValidLatLng(lat, lng) ? lat : wardLat;
  const baseLng = typeof lat === "number" && typeof lng === "number" && isValidLatLng(lat, lng) ? lng : wardLng;

  const collides = (cLat: number, cLng: number) =>
    existingIssues.some(
      (i) =>
        isValidLatLng(i.lat, i.lng) &&
        Math.abs(i.lat - cLat) < 0.00025 &&
        Math.abs(i.lng - cLng) < 0.00025,
    );

  if (!collides(baseLat, baseLng)) {
    return { lat: baseLat, lng: baseLng };
  }

  // Golden-angle spiral offset (~60m to ~240m) so pins fan out around the point cleanly
  const goldenAngle = 2.39996323;
  for (let step = 1; step <= 24; step++) {
    const angle = (seed + step) * goldenAngle;
    const radius = 0.00055 + step * 0.00018;
    const candLat = Number((baseLat + Math.sin(angle) * radius).toFixed(6));
    const candLng = Number((baseLng + Math.cos(angle) * radius).toFixed(6));
    if (!collides(candLat, candLng)) {
      return { lat: candLat, lng: candLng };
    }
  }

  return {
    lat: Number((baseLat + 0.0007).toFixed(6)),
    lng: Number((baseLng + 0.0007).toFixed(6)),
  };
}

export function normalizeNewIssue(issue: MapPin, existingIssues: MapPin[]): MapPin {
  const category: IssueCategory = issue.category in CATEGORY_ICON_META ? issue.category : "pothole";
  const loc = normalizeWardAndDistrict({
    districtId: issue.districtId,
    districtName: issue.districtName,
    wardId: issue.wardId,
    wardName: issue.wardName ?? issue.ward,
    ward: issue.ward,
    landmark: issue.landmark,
    lat: issue.lat,
    lng: issue.lng,
  });

  const coords = resolveNonOverlappingCoords(
    issue.lat,
    issue.lng,
    loc.wardLat,
    loc.wardLng,
    existingIssues,
    existingIssues.length + 1,
  );

  // Compute deterministic SVG coordinates inside Ward 24 SVG viewport (800x600) if missing
  const x =
    typeof issue.x === "number" && Number.isFinite(issue.x)
      ? Math.max(60, Math.min(740, issue.x))
      : Math.max(120, Math.min(680, Math.round(400 + (coords.lng - loc.wardLng) * 18000)));
  const y =
    typeof issue.y === "number" && Number.isFinite(issue.y)
      ? Math.max(60, Math.min(540, issue.y))
      : Math.max(80, Math.min(520, Math.round(300 - (coords.lat - loc.wardLat) * 18000)));

  return {
    ...issue,
    id: issue.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category,
    categoryIcon: issue.categoryIcon ?? CATEGORY_ICON_META[category].icon,
    status: issue.status ?? "submitted",
    lat: coords.lat,
    lng: coords.lng,
    x,
    y,
    districtId: loc.districtId,
    districtName: loc.districtName,
    wardId: loc.wardId,
    wardNumber: extractWardNumber(loc.wardName),
    wardName: loc.wardName,
    ward: loc.wardName,
    landmark: issue.landmark?.trim() || loc.wardName,
    reportedAt: issue.reportedAt || new Date().toISOString(),
    aiAnalysis:
      issue.aiAnalysis ??
      analyzeCivicIssueWithAI({
        image: issue.beforeImage,
        title: issue.title,
        description: issue.description,
        category,
        severity: issue.severity,
        rootCause: issue.rootCause,
        districtName: loc.districtName,
        wardName: loc.wardName,
        landmark: issue.landmark?.trim() || loc.wardName,
        lat: coords.lat,
        lng: coords.lng,
        confirmations: issue.confirmations,
        claimedExpenseInr: issue.claimedExpenseInr,
      }),
  };
}

/** Reads an uploaded image File into a compact base64 Data URL so photos persist across tabs & reloads. */
export function readImageFileAsDataUrl(file: File, maxDim = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === "undefined") {
      reject(new Error("FileReader unavailable"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawDataUrl || typeof Image === "undefined" || typeof document === "undefined") {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || maxDim) * scale));
          const h = Math.max(1, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
