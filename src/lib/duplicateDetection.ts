import { IssueCategory, MapPin } from "@/lib/mockData";
import { haversineMetres } from "@/lib/slaUtils";

export interface DuplicateCandidateInput {
  title?: string;
  description?: string;
  category?: IssueCategory;
  wardName?: string;
  landmark?: string;
  districtName?: string;
  lat?: number;
  lng?: number;
}

export interface SimilarIssueMatch {
  issue: MapPin;
  score: number; // 0-100 confidence
  distanceM?: number;
  matchReason: string;
  matchedKeywords: string[];
}

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "in", "on", "at", "to", "for", "of", "with", "by", "from", "near",
  "around", "opposite", "beside", "next", "front", "behind", "and", "or",
  "but", "this", "that", "these", "those", "there", "here", "it", "its",
  "very", "really", "please", "kindly", "help", "urgent", "immediately",
  "has", "have", "had", "not", "no", "since", "days", "day", "getting",
  "causing", "issue", "problem", "complaint", "report",
]);

const GENERIC_LOCATION_WORDS = new Set([
  "road", "rd", "street", "st", "main", "cross", "circle", "layout",
  "stage", "phase", "block", "sector", "ward", "area", "city", "town",
  "colony", "extension", "extn", "opp", "nr", "junction", "signal",
  "bus", "stop", "stand", "park", "nagar", "puram", "halli",
]);

function stemToken(token: string): string {
  const syn: Record<string, string> = {
    potholes: "pothole",
    pit: "pothole",
    pits: "pothole",
    crater: "pothole",
    craters: "pothole",
    streetlights: "streetlight",
    lamps: "streetlight",
    lamp: "streetlight",
    lights: "light",
    garbage: "waste",
    trash: "waste",
    litter: "waste",
    rubbish: "waste",
    dumping: "waste",
    drains: "drain",
    drainage: "drain",
    sewage: "drain",
    gutter: "drain",
    gutters: "drain",
    pipes: "pipe",
    pipeline: "pipe",
    pipelines: "pipe",
    leaking: "leak",
    leaks: "leak",
    leakage: "leak",
    overflowing: "overflow",
    overflows: "overflow",
    clogged: "clog",
    clogging: "clog",
    blocked: "block",
    blocking: "block",
    flooded: "flood",
    flooding: "flood",
    waterlogging: "flood",
    waterlogged: "flood",
    signals: "signal",
    wires: "wire",
    cables: "wire",
    damaged: "damage",
    damage: "damage",
    broken: "broke",
    cracked: "crack",
    darkness: "dark",
  };
  if (syn[token]) return syn[token];
  if (token.length > 4 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

/** Normalizes text into unique meaningful stemmed tokens (removing punctuation & stop words). */
export function tokenizeNormalized(raw?: string): string[] {
  if (!raw) return [];
  const cleaned = raw
    .toLowerCase()
    .replace(/\bstreet\s+light(s)?\b/g, "streetlight")
    .replace(/\bwater\s+logg?(ed|ing)?\b/g, "flood")
    .replace(/\bman\s+hole(s)?\b/g, "manhole")
    .replace(/\broad\s+work(s)?\b/g, "road")
    .replace(/[^a-z0-9\s]/g, " ");

  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of cleaned.split(/\s+/)) {
    if (!part || part.length < 2) continue;
    if (/^\d+$/.test(part)) continue;
    if (STOP_WORDS.has(part)) continue;
    const stemmed = stemToken(part);
    if (!STOP_WORDS.has(stemmed) && !seen.has(stemmed)) {
      seen.add(stemmed);
      out.push(stemmed);
    }
  }
  return out;
}

function normalizeWardLabel(ward?: string): string {
  if (!ward) return "";
  return ward
    .toLowerCase()
    .replace(/^ward\s*(no\.?)?\s*\d+\s*[-—:]*\s*/i, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function intersection(a: string[], b: string[]): string[] {
  const bSet = new Set(b);
  return a.filter((t) => bSet.has(t));
}

/**
 * Smart Real-Time Duplicate Issue Detection.
 *
 * Matches a candidate report against open issues (`status !== "resolved"`) when:
 * 1. Location / Ward overlaps (same ward, overlapping street/landmark tokens, or <= 300m coords), AND
 * 2. Either category matches with overlapping problem keywords / close proximity,
 *    OR title/description keyword similarity exceeds the similarity threshold.
 */
export function findSimilarIssues(
  candidate: DuplicateCandidateInput,
  existingIssues: MapPin[],
  options?: { radiusMetres?: number; maxResults?: number },
): SimilarIssueMatch[] {
  const radiusM = options?.radiusMetres ?? 300;
  const maxResults = options?.maxResults ?? 3;

  const candTitleRaw = (candidate.title ?? "").trim();
  const candTitleTokens = tokenizeNormalized(candTitleRaw);
  const candDescTokens = tokenizeNormalized(candidate.description);
  const candProblemAll = Array.from(new Set([...candTitleTokens, ...candDescTokens]));

  const candWardNorm = normalizeWardLabel(candidate.wardName);
  const candDistrictNorm = (candidate.districtName ?? "").trim().toLowerCase();
  const candLocationTokens = Array.from(
    new Set([
      ...tokenizeNormalized(candWardNorm),
      ...tokenizeNormalized(candidate.landmark),
      // Also inspect title tokens in case the citizen typed a landmark/area inside the title
      ...candTitleTokens,
    ]),
  );

  const hasTypedText = candTitleRaw.length >= 3 || (candidate.description ?? "").trim().length >= 5;
  const hasCoords =
    typeof candidate.lat === "number" &&
    typeof candidate.lng === "number" &&
    candidate.lat !== 0 &&
    candidate.lng !== 0;

  const matches: SimilarIssueMatch[] = [];

  for (const issue of existingIssues) {
    if (issue.status === "resolved") continue;

    // Skip issues in a clearly different district/city when both specify districtName
    const issueDistrictNorm = (issue.districtName ?? "").trim().toLowerCase();
    if (candDistrictNorm && issueDistrictNorm && candDistrictNorm !== issueDistrictNorm) {
      continue;
    }

    const distanceM =
      hasCoords && issue.lat && issue.lng
        ? haversineMetres(candidate.lat!, candidate.lng!, issue.lat, issue.lng)
        : undefined;
    const withinGeo = distanceM !== undefined && distanceM <= radiusM;

    const issueWardNorm = normalizeWardLabel(issue.wardName ?? issue.ward);
    const sameWard =
      Boolean(candWardNorm && issueWardNorm) &&
      (candWardNorm === issueWardNorm ||
        candWardNorm.includes(issueWardNorm) ||
        issueWardNorm.includes(candWardNorm));

    const issueLocationTokens = Array.from(
      new Set([
        ...tokenizeNormalized(issueWardNorm),
        ...tokenizeNormalized(issue.landmark),
        ...tokenizeNormalized(issue.title),
      ]),
    );
    const sharedLocAll = intersection(candLocationTokens, issueLocationTokens);
    const sharedSpecificLoc = sharedLocAll.filter((t) => !GENERIC_LOCATION_WORDS.has(t));
    const landmarkMatches = sharedSpecificLoc.length >= 1 || sharedLocAll.length >= 2;

    const locationOverlaps = withinGeo || sameWard || landmarkMatches;
    if (!locationOverlaps) continue;

    const issueTextTokens = Array.from(
      new Set([
        ...tokenizeNormalized(issue.title),
        ...tokenizeNormalized(issue.description),
        ...tokenizeNormalized(issue.rootCause),
      ]),
    );

    const issueTitleTokens = tokenizeNormalized(issue.title);
    const sharedTextTokens = intersection(candProblemAll, issueTextTokens);
    const sharedTitleTokens = intersection(candTitleTokens, issueTitleTokens);

    // Separate pure non-location problem words so matching on just "kuvempunagar" doesn't collide unrelated categories
    const issueLocOnlySet = new Set([
      ...tokenizeNormalized(issueWardNorm),
      ...tokenizeNormalized(issue.landmark),
    ]);
    const sharedNonLocProblemTokens = sharedTextTokens.filter(
      (t) => !issueLocOnlySet.has(t) || !candWardNorm.includes(t),
    );

    const unionSize = new Set([...candTitleTokens, ...issueTitleTokens]).size;
    const jaccardTitle = unionSize > 0 ? sharedTitleTokens.length / unionSize : 0;
    const minTitleLen = Math.min(candTitleTokens.length, issueTitleTokens.length);
    const overlapCoeff = minTitleLen > 0 ? sharedTitleTokens.length / minTitleLen : 0;

    const sameCategory = Boolean(candidate.category && candidate.category === issue.category);
    const exactTitleMatch =
      candTitleRaw.length >= 3 &&
      candTitleRaw.toLowerCase() === issue.title.trim().toLowerCase();

    // Condition A: Category matches with overlapping problem keywords (or <=250m direct pin proximity)
    const closeSameCategoryPin = sameCategory && distanceM !== undefined && distanceM <= 250;
    const categoryPlusKeyword =
      sameCategory &&
      hasTypedText &&
      (sharedNonLocProblemTokens.length >= 1 || overlapCoeff >= 0.35);

    // Condition B: Strong title/keyword similarity across location overlap
    const titleSimilarityMatch =
      hasTypedText &&
      (exactTitleMatch ||
        (sharedTitleTokens.length >= 2 && (jaccardTitle >= 0.25 || overlapCoeff >= 0.45)) ||
        (sameCategory && jaccardTitle >= 0.28) ||
        sharedNonLocProblemTokens.length >= 2);

    if (!closeSameCategoryPin && !categoryPlusKeyword && !titleSimilarityMatch) {
      continue;
    }

    let score = 0;
    if (sameCategory) score += 30;
    if (withinGeo && distanceM !== undefined) {
      score += Math.max(10, Math.round(35 * (1 - distanceM / (radiusM + 50))));
    } else if (sameWard) {
      score += 22;
    } else if (landmarkMatches) {
      score += 18;
    }
    score += Math.min(35, Math.round(Math.max(jaccardTitle, overlapCoeff) * 35));
    score += Math.min(15, sharedTextTokens.length * 5);
    score = Math.min(99, score);

    const reasons: string[] = [];
    if (withinGeo && distanceM !== undefined) {
      reasons.push(`${Math.round(distanceM)}m away`);
    } else if (sameWard) {
      reasons.push("Same ward");
    } else if (sharedSpecificLoc.length > 0) {
      reasons.push(`Matching location (${sharedSpecificLoc[0]})`);
    }
    if (sameCategory) reasons.push("Same category");
    if (sharedTitleTokens.length > 0) {
      reasons.push(`Keywords: ${sharedTitleTokens.slice(0, 3).join(", ")}`);
    }

    matches.push({
      issue,
      score,
      distanceM,
      matchReason: reasons.join(" · "),
      matchedKeywords: sharedTextTokens.slice(0, 5),
    });
  }

  return matches
    .sort((a, b) => b.score - a.score || (a.distanceM ?? 99999) - (b.distanceM ?? 99999))
    .slice(0, maxResults);
}
