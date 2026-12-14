import { IssueCategory, IssuePriority, MapPin } from "./mockData";
import { KARNATAKA_DISTRICTS } from "./karnatakaData";
import { isIssueOwnedByUser } from "./civicScore";

export interface MapFilters {
  status: string;      // "all" | "critical" | "work_in_progress" | "resolved" | "mine"
  category: string;    // "" | IssueCategory
  priority?: string;   // "" | IssuePriority
  search: string;
  districtId?: string; // "" (All Cities) | district.id (e.g. "mysuru", "shivamogga")
  ward: string;        // "" (All Wards) | wardName
}

export const DEFAULT_FILTERS: MapFilters = {
  status: "all",
  category: "",
  priority: "",
  search: "",
  districtId: "",
  ward: "",
};

export function isFilterDirty(filters: MapFilters): boolean {
  return (
    filters.status !== "all" ||
    filters.category !== "" ||
    (filters.priority ?? "") !== "" ||
    filters.search.trim() !== "" ||
    filters.ward !== ""
  );
}

export function clearIssueFiltersKeepingCity(filters: MapFilters): MapFilters {
  return {
    ...DEFAULT_FILTERS,
    districtId: filters.districtId ?? "",
  };
}

export interface FilterOptions {
  keepIssueId?: string | null;
  currentUserPhone?: string;
  currentUserId?: string;
}

export function issueMatchesFilters(
  issue: MapPin,
  filters: MapFilters,
  options?: Pick<FilterOptions, "currentUserPhone" | "currentUserId">,
): boolean {
  if (filters.districtId && issue.districtId !== filters.districtId) {
    return false;
  }

  if (filters.status === "critical") {
    if (issue.severity !== "critical" && issue.severity !== "high") return false;
  } else if (filters.status === "work_in_progress") {
    if (
      issue.status !== "assigned" &&
      issue.status !== "under_inspection" &&
      issue.status !== "work_in_progress" &&
      issue.status !== "proof_uploaded" &&
      issue.status !== "pending_approval"
    ) {
      return false;
    }
  } else if (filters.status === "resolved") {
    if (issue.status !== "resolved") return false;
  } else if (filters.status === "mine") {
    if (!isIssueOwnedByUser(issue, options?.currentUserPhone, options?.currentUserId)) {
      return false;
    }
  }

  if (filters.category && issue.category !== (filters.category as IssueCategory)) {
    return false;
  }

  if (filters.priority && (issue.priority ?? "normal") !== (filters.priority as IssuePriority)) {
    return false;
  }

  if (filters.ward && (issue.wardName ?? issue.ward ?? "") !== filters.ward) {
    return false;
  }

  const q = filters.search.trim().toLowerCase();
  if (q) {
    const hay = `${issue.title} ${issue.landmark} ${issue.description} ${issue.ticketId} ${issue.wardName ?? ""} ${issue.districtName ?? ""} ${issue.category}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

export function filterIssues(
  issues: MapPin[],
  filters: MapFilters,
  options?: FilterOptions,
): MapPin[] {
  const keepId = options?.keepIssueId ?? null;
  return issues.filter((issue) => {
    if (keepId && issue.id === keepId) return true;
    return issueMatchesFilters(issue, filters, options);
  });
}

export function getDistrictIdForWard(wardName: string): string | undefined {
  if (!wardName) return undefined;
  for (const dist of KARNATAKA_DISTRICTS) {
    if (dist.wards.some((w) => w.name === wardName)) {
      return dist.id;
    }
  }
  return undefined;
}

/**
 * Ensures an issue is guaranteed to be visible in both the map and right-hand feed:
 * switches active city if the issue belongs to another city, and clears any
 * conflicting status, category, priority, ward, or search filters.
 */
export function ensureIssueVisibleInFilters(prev: MapFilters, issue: MapPin): MapFilters {
  const next: MapFilters = { ...prev };

  if (prev.districtId && issue.districtId && prev.districtId !== issue.districtId) {
    next.districtId = issue.districtId;
    next.ward = "";
  }

  if (
    prev.status === "resolved" ||
    prev.status === "work_in_progress" ||
    (prev.status === "critical" && issue.severity !== "critical" && issue.severity !== "high")
  ) {
    next.status = "all";
  }

  if (prev.category && prev.category !== issue.category) {
    next.category = "";
  }

  if (prev.priority && prev.priority !== (issue.priority ?? "normal")) {
    next.priority = "";
  }

  if (prev.ward && prev.ward !== (issue.wardName ?? issue.ward ?? "")) {
    next.ward = "";
  }

  const q = prev.search.trim().toLowerCase();
  if (q) {
    const hay = `${issue.title} ${issue.landmark} ${issue.description} ${issue.ticketId} ${issue.wardName ?? ""} ${issue.districtName ?? ""} ${issue.category}`.toLowerCase();
    if (!hay.includes(q)) next.search = "";
  }

  return next;
}

export const resetConflictingFilters = ensureIssueVisibleInFilters;
