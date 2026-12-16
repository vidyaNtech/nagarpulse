import { MapPin } from "./mockData";

export interface ScoreBreakdownItem {
  label: string;
  pointsEach: number;
  count: number;
  subtotal: number;
}

export interface CivicTierInfo {
  tier: string;
  nextTierName: string;
  tierMin: number;
  nextMilestone: number;
  pct: number;
}

export interface CitizenImpactSummary {
  score: number;
  tierInfo: CivicTierInfo;
  issuesFiled: number;
  issuesResolved: number;
  verifiedResolutions: number;
  confirmationsReceived: number;
  confirmationsGiven: number;
  breakdown: ScoreBreakdownItem[];
}

/** Normalizes any phone input to its canonical 10-digit Indian mobile string (or empty string). */
export function normalizePhone10(phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/** Single canonical ownership identifier used across report submission, My Reports, Mine filter, and owner-only actions. */
export function normalizeOwnerKey(phone?: string | null, id?: string | null): string {
  const phone10 = normalizePhone10(phone);
  if (phone10.length === 10) return phone10;
  const cleanId = (id ?? "").trim().toLowerCase().replace(/^cit_/, "");
  const idDigits = cleanId.replace(/\D/g, "");
  if (idDigits.length === 10) return idDigits;
  return cleanId;
}

export function isIssueOwnedByUser(
  issue: Pick<MapPin, "reporterPhone" | "reportedByMobile" | "reporterId" | "isMine">,
  userPhone?: string,
  userId?: string,
): boolean {
  const userKey = normalizeOwnerKey(userPhone, userId);
  const issueKey = normalizeOwnerKey(issue.reporterPhone ?? issue.reportedByMobile, issue.reporterId);
  if (!userKey || !issueKey) return false;
  return userKey === issueKey;
}

export function getCivicTierInfo(score: number): CivicTierInfo {
  const tiers: { min: number; max: number; name: string; nextName: string }[] = [
    { min: 0,    max: 100,  name: "Civic Starter",        nextName: "Active Watchdog" },
    { min: 100,  max: 300,  name: "Active Watchdog",      nextName: "Silver Ward Steward" },
    { min: 300,  max: 800,  name: "Silver Ward Steward",  nextName: "Gold Civic Guardian" },
    { min: 800,  max: 1500, name: "Gold Civic Guardian",  nextName: "Platinum Urban Steward" },
    { min: 1500, max: 2500, name: "Platinum Urban Steward", nextName: "Civic Legend" },
  ];

  const current =
    tiers.find((t) => score >= t.min && score < t.max) ?? tiers[tiers.length - 1];
  const span = Math.max(1, current.max - current.min);
  const pct = Math.min(100, Math.max(0, Math.round(((score - current.min) / span) * 100)));

  return {
    tier: current.name,
    nextTierName: current.nextName,
    tierMin: current.min,
    nextMilestone: current.max,
    pct,
  };
}

export function computeCitizenImpact(
  issues: MapPin[],
  userPhone?: string,
  userId?: string,
  confirmationsGiven = 0,
): CitizenImpactSummary {
  const myIssues = issues.filter((i) => isIssueOwnedByUser(i, userPhone, userId));
  const issuesFiled = myIssues.length;
  const issuesResolved = myIssues.filter((i) => i.status === "resolved").length;
  const verifiedResolutions = myIssues.filter(
    (i) => i.status === "resolved" && typeof i.citizenRating === "number",
  ).length;
  const confirmationsReceived = myIssues.reduce(
    (sum, i) => sum + Math.max(0, i.confirmations || 0),
    0,
  );

  const breakdown: ScoreBreakdownItem[] = [
    {
      label: "Reports Submitted",
      pointsEach: 50,
      count: issuesFiled,
      subtotal: issuesFiled * 50,
    },
    {
      label: "Community Hype Received",
      pointsEach: 10,
      count: confirmationsReceived,
      subtotal: confirmationsReceived * 10,
    },
    {
      label: "Verified & Rated Resolutions",
      pointsEach: 40,
      count: verifiedResolutions,
      subtotal: verifiedResolutions * 40,
    },
    {
      label: "Neighbor Reports Supported",
      pointsEach: 5,
      count: confirmationsGiven,
      subtotal: confirmationsGiven * 5,
    },
  ];

  const score = breakdown.reduce((sum, item) => sum + item.subtotal, 0);

  return {
    score,
    tierInfo: getCivicTierInfo(score),
    issuesFiled,
    issuesResolved,
    verifiedResolutions,
    confirmationsReceived,
    confirmationsGiven,
    breakdown,
  };
}
