/**
 * SLA utilities — pure functions, no React, safe to import anywhere.
 *
 * "simOffset" is a number of simulated extra milliseconds added to Date.now()
 * by the demo time-warp controls. Pass 0 in production.
 */

import {
  MapPin,
  IssueCategory,
  IssuePriority,
  IssueSeverity,
  SLA_HOURS_BY_CATEGORY,
  SLA_PRIORITY_MULTIPLIER,
  ESCALATION_THRESHOLDS,
} from "./mockData";

// ── SLA window in milliseconds ────────────────────────────────────────────────
export function getSlaMs(category: IssueCategory, priority: IssuePriority = "normal"): number {
  const baseH = SLA_HOURS_BY_CATEGORY[category];
  const mult  = SLA_PRIORITY_MULTIPLIER[priority];
  return baseH * mult * 3_600_000;
}

// ── SLA status ─────────────────────────────────────────────────────────────────
export type SlaStatus = "on_track" | "at_risk" | "breached";

export interface SlaInfo {
  status: SlaStatus;
  deadlineMs: number;       // absolute epoch ms
  remainingMs: number;      // positive = time left, negative = overdue
  pctElapsed: number;       // 0-100
  pctRemaining: number;     // 0-100
  isLowTime: boolean;       // <= 25% time remaining or overdue
  label: string;            // human-readable badge text
  color: string;            // tailwind text color class
  bg: string;               // tailwind bg color class
  ring: string;             // tailwind border color class
}

/**
 * Compute SLA info for an issue.
 * @param issue      The issue record
 * @param simOffset  Extra ms added to now for time-warp demo (default 0)
 */
export function getSlaInfo(issue: MapPin, simOffset = 0): SlaInfo | null {
  // Only active (non-resolved, non-submitted-without-assignment) issues have SLA
  if (issue.status === "resolved" || issue.status === "submitted") return null;

  const startAt = issue.assignedAt ?? issue.reportedAt;
  const startMs = new Date(startAt).getTime();
  const baseSlaMs = getSlaMs(issue.category, issue.priority ?? "normal");
  const extraMs   = (issue.extraTimeHours ?? 0) * 3_600_000;
  const totalWindowMs = Math.max(3_600_000, baseSlaMs + extraMs);
  const deadlineMs = startMs + totalWindowMs;
  const nowMs = Date.now() + simOffset;
  const remainingMs = deadlineMs - nowMs;
  const pctElapsed  = Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / totalWindowMs) * 100)));
  const pctRemaining = Math.max(0, Math.min(100, 100 - pctElapsed));
  const isLowTime = remainingMs <= totalWindowMs * 0.25;

  let status: SlaStatus;
  if   (remainingMs <= 0)                      status = "breached";
  else if (isLowTime)                          status = "at_risk";
  else                                         status = "on_track";

  const cfg = SLA_STYLE[status];

  return { status, deadlineMs, remainingMs, pctElapsed, pctRemaining, isLowTime, ...cfg };
}

const SLA_STYLE: Record<SlaStatus, { label: string; color: string; bg: string; ring: string }> = {
  on_track: { label: "On Track",  color: "#059669", bg: "#d1fae5", ring: "#059669" },
  at_risk:  { label: "At Risk",   color: "#d97706", bg: "#fef3c7", ring: "#d97706" },
  breached: { label: "Overdue",   color: "#dc2626", bg: "#fee2e2", ring: "#dc2626" },
};

// ── Format remaining time ─────────────────────────────────────────────────────
export function formatRemaining(ms: number): string {
  if (ms <= 0) {
    const over = Math.abs(ms);
    const h = Math.floor(over / 3_600_000);
    if (h >= 24) return `${Math.floor(h / 24)}d overdue`;
    return `${h}h overdue`;
  }
  const h = Math.floor(ms / 3_600_000);
  if (h >= 48) return `${Math.floor(h / 24)}d left`;
  if (h >= 1)  return `${h}h left`;
  return `${Math.floor(ms / 60_000)}m left`;
}

// ── Haversine distance (metres) ───────────────────────────────────────────────
export function haversineMetres(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const a  = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Threshold: within 300 m of the report pin counts as "on-site"
export const GEO_FENCE_METRES = 300;

export function checkGeoFence(
  reportLat: number, reportLng: number,
  proofLat: number,  proofLng: number
): { verified: boolean; distanceM: number } {
  const d = haversineMetres(reportLat, reportLng, proofLat, proofLng);
  return { verified: d <= GEO_FENCE_METRES, distanceM: Math.round(d) };
}

// ── Duplicate detection ───────────────────────────────────────────────────────
export interface DuplicateMatch {
  issue: MapPin;
  distanceM: number;
}

/**
 * Find active issues of the same category within `radiusM` metres of a point.
 * Returns up to `limit` results sorted by distance.
 */
export function findNearbyDuplicates(
  lat: number,
  lng: number,
  category: IssueCategory,
  issues: MapPin[],
  radiusM = 500,
  limit = 3
): DuplicateMatch[] {
  return issues
    .filter((i) => i.category === category && i.status !== "resolved" && i.status !== "submitted")
    .map((i) => ({ issue: i, distanceM: Math.round(haversineMetres(lat, lng, i.lat, i.lng)) }))
    .filter((m) => m.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

// ── Confirmation-based escalation ─────────────────────────────────────────────
/**
 * Returns the new priority if the confirmation count crosses a threshold,
 * or null if no escalation is needed.
 */
export function getEscalatedPriority(
  confirmations: number,
  currentPriority: IssuePriority = "normal"
): IssuePriority | null {
  const order: IssuePriority[] = ["normal", "urgent", "critical_sla"];
  let best: IssuePriority | null = null;

  for (const threshold of ESCALATION_THRESHOLDS) {
    if (confirmations >= threshold.confirmations) {
      const tIdx = order.indexOf(threshold.newPriority);
      const cIdx = order.indexOf(currentPriority);
      if (tIdx > cIdx) best = threshold.newPriority;
    }
  }
  return best;
}

// ── Severity from confirmation heat ───────────────────────────────────────────
export function getConfirmationTier(confirmations: number): {
  label: string; color: string; bg: string;
} {
  if (confirmations >= 15) return { label: "High Impact",  color: "#dc2626", bg: "#fee2e2" };
  if (confirmations >= 8)  return { label: "Active",       color: "#d97706", bg: "#fef3c7" };
  if (confirmations >= 3)  return { label: "Confirmed",    color: "#2563eb", bg: "#dbeafe" };
  return                          { label: "New",           color: "#64748b", bg: "#f1f5f9" };
}

// ── Auto-breach escalation ────────────────────────────────────────────────────
/**
 * Applies time-based escalations to the full issues list.
 * Returns a new array; unchanged issues return the same object reference.
 */
export function applyTimeEscalations(issues: MapPin[], simOffset = 0): MapPin[] {
  return issues.map((issue) => {
    if (issue.status === "resolved" || issue.status === "submitted") return issue;
    const sla = getSlaInfo(issue, simOffset);
    if (!sla) return issue;

    // If SLA breached and not already escalated to critical_sla
    if (sla.status === "breached" && issue.priority !== "critical_sla") {
      const historyEntry = {
        at: new Date(Date.now() + simOffset).toISOString(),
        by: "System",
        role: "authority" as const,
        action: `SLA breached — auto-escalated to Critical SLA`,
      };
      return {
        ...issue,
        priority: "critical_sla",
        history: [...(issue.history ?? []), historyEntry],
      };
    }
    return issue;
  });
}
