import { MapPin } from "./mockData";

export interface WardScore {
  wardName: string;
  districtName: string;
  total: number;
  resolved: number;
  resolutionRate: number;    // 0-100
  avgResolutionHours: number | null;  // null if no resolved issues
  reopenRate: number;        // 0-100
  rank: number;
}

export function computeWardScorecard(issues: MapPin[]): WardScore[] {
  // Group by wardName
  const map = new Map<string, MapPin[]>();
  for (const issue of issues) {
    const key = issue.wardName ?? "Unknown Ward";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(issue);
  }

  const scores: WardScore[] = [];
  Array.from(map.entries()).forEach(([wardName, wardIssues]) => {
    const total    = wardIssues.length;
    const resolved = wardIssues.filter((i: MapPin) => i.status === "resolved").length;
    const reopened = wardIssues.filter((i: MapPin) => i.status === "reopened").length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const reopenRate     = resolved > 0 ? Math.round((reopened / resolved) * 100) : 0;

    const resolvedWithTimes = wardIssues.filter(
      (i: MapPin) => i.status === "resolved" && i.resolvedAt && i.reportedAt
    );
    const avgResolutionHours = resolvedWithTimes.length > 0
      ? Math.round(
          resolvedWithTimes.reduce((acc: number, i: MapPin) => {
            const diff = new Date(i.resolvedAt!).getTime() - new Date(i.reportedAt).getTime();
            return acc + diff / 3_600_000;
          }, 0) / resolvedWithTimes.length
        )
      : null;

    scores.push({
      wardName,
      districtName: wardIssues[0].districtName ?? "",
      total,
      resolved,
      resolutionRate,
      avgResolutionHours,
      reopenRate,
      rank: 0,
    });
  });

  // Rank by resolution rate descending, then by total issues ascending (more issues = harder)
  scores.sort((a, b) => {
    if (b.resolutionRate !== a.resolutionRate) return b.resolutionRate - a.resolutionRate;
    return a.total - b.total;
  });
  scores.forEach((s, i) => { s.rank = i + 1; });
  return scores;
}
