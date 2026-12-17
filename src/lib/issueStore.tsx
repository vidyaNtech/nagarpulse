"use client";
import React, {
  createContext, useContext, useState, useCallback, useRef, useEffect, ReactNode,
} from "react";
import {
  MapPin, MOCK_ISSUES, SUBORDINATES,
  IssueCategory, IssuePriority, IssueStatus, Subordinate, FieldDepartment, AiIssueAnalysis,
} from "./mockData";
import { KARNATAKA_DISTRICTS } from "./karnatakaData";
import { REAL_TEST_PHONES, sanitizeTenDigitMobile } from "./officialRoster";
import { getEscalatedPriority } from "./slaUtils";
import { useNotifications, statusMessage } from "./notificationStore";
import { normalizeNewIssue } from "./issueUtils";
import { analyzeCivicIssueWithAI, evaluateFundMisuse, extractWardNumber } from "./aiAnalyzer";
import { isIssueOwnedByUser } from "./civicScore";
import {
  createDispatchToken,
  parseDispatchToken,
  buildIssueFromTokenPayload,
} from "./dispatchToken";
import { buildLocalizedDispatchMessage, WorkOrderLang } from "./workOrderI18n";

export interface OfficerStamp {
  name: string;
  empId?: string;
  designation?: string;
}

export interface FieldDispatchRecord {
  id: string;
  ticketId: string;
  issueId: string;
  title: string;
  category: IssueCategory;
  districtName: string;
  wardNumber: string;
  wardName: string;
  landmark: string;
  lat: number;
  lng: number;
  deadline: string;
  priority: IssuePriority;
  subordinateName: string;
  subordinateEmpId: string;
  subordinateMobile: string;
  authorityName: string;
  authorityEmpId?: string;
  instructions?: string;
  aiWorkers?: number;
  aiMaterialsText?: string;
  aiBudgetInr?: number;
  aiPermanentFix?: string;
  token: string;
  magicLink: string;
  dispatchLang?: WorkOrderLang;
  dispatchedAt: string;
  smsSimulated?: boolean;
  dispatchMessage?: string;
}

export function buildDispatchMessage(
  record: Pick<
    FieldDispatchRecord,
    | "ticketId"
    | "title"
    | "category"
    | "districtName"
    | "wardNumber"
    | "wardName"
    | "landmark"
    | "lat"
    | "lng"
    | "deadline"
    | "priority"
    | "instructions"
    | "aiWorkers"
    | "aiMaterialsText"
    | "aiBudgetInr"
    | "aiPermanentFix"
    | "dispatchLang"
  > & { aiAnalysis?: AiIssueAnalysis },
  fullLink: string,
  langOverride?: WorkOrderLang,
): string {
  return buildLocalizedDispatchMessage(
    record,
    fullLink,
    langOverride ?? record.dispatchLang ?? "en",
  );
}

const STORAGE_ISSUES_KEY = "nagarpulse_issues_v3";
const STORAGE_DISPATCHES_KEY = "nagarpulse_dispatches_v2";
const STORAGE_ACTIVE_TOKENS_KEY = "nagarpulse_dispatch_tokens_v1";
const STORAGE_STAFF_KEY = "nagarpulse_ward_officers_v1";
const LEGACY_STORAGE_STAFF_KEY = "nagarpulse_ward_staff_v2";
const STORAGE_USER_CONFIRMS_KEY = "nagarpulse_user_confirms_v2";

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function getIssueUpdatedAtMs(issue: Partial<MapPin>): number {
  const candidates = [
    issue.updatedAt,
    issue.ratedAt,
    issue.resolvedAt,
    issue.authorityVerifiedAt,
    issue.proofSubmittedAt,
    issue.workStartedAt,
    issue.assignedAt,
    issue.delayUpdatedAt,
    issue.dispatchedAt,
    issue.reportedAt,
  ];
  let max = 0;
  for (const c of candidates) {
    if (!c) continue;
    const t = new Date(c).getTime();
    if (Number.isFinite(t) && t > max) max = t;
  }
  return max;
}

function pushToIssuesApi(method: "POST" | "PATCH", payload: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  void fetch("/api/issues", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Ignore transient network errors; local state stays persisted
  });
}

export interface StoredDispatchTokenEntry {
  token: string;
  ticketId: string;
  issuedAt: string;
}

export interface UpsertWardSubordinateInput {
  districtId: string;
  districtName: string;
  wardId: string;
  wardName: string;
  name: string;
  empId: string;
  mobile: string;
  designation?: string;
  department?: FieldDepartment;
  isActive?: boolean;
}

export interface EnrollFieldStaffInput {
  name: string;
  empId: string;
  designation: string;
  department: Subordinate["department"];
  mobile: string;
  wardId: string;
  wardName: string;
}

export function ticketSlug(ticketId: string): string {
  return ticketId.replace(/^#/, "").trim();
}

export function buildMagicLink(ticketId: string, token: string): string {
  return `/field-task/${encodeURIComponent(ticketSlug(ticketId))}?d=${encodeURIComponent(token)}`;
}

function makeDispatchToken(): string {
  return `np_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const SEED_TOKENS: Record<string, string> = {};

const SEEDED_ACTIVE_TOKENS: Record<string, StoredDispatchTokenEntry> = {};

function buildDefaultWardSubordinates(): Subordinate[] {
  const result: Subordinate[] = [...SUBORDINATES];
  const coveredWardIds = new Set(result.map((s) => s.wardId));
  const officerNames = [
    "Harish Gowda", "Savitha K.", "Raghavendra M.", "Deepak Shetty",
    "Anand Kulkarni", "Pallavi Rao", "Kiran Patil", "Nagesh Urs",
  ];
  let idx = 0;
  for (const dist of KARNATAKA_DISTRICTS) {
    for (const ward of dist.wards) {
      if (coveredWardIds.has(ward.id)) continue;
      const wardNo = extractWardNumber(ward.name);
      const name = officerNames[idx % officerNames.length];
      const initials = name.split(/\s+/).map((p) => p[0]?.toUpperCase() ?? "").join("").slice(0, 2) || "JE";
      const code = dist.id.slice(0, 3).toUpperCase();
      result.push({
        id: `ward_sub_${ward.id}`,
        name,
        empId: `${code}-WD${wardNo.padStart(2, "0")}-JE`,
        mobile: REAL_TEST_PHONES[idx % REAL_TEST_PHONES.length],
        designation: `Ward ${wardNo} Dedicated Field Engineer`,
        department: "Road Maintenance",
        districtId: dist.id,
        districtName: dist.name,
        wardNumber: wardNo,
        wardId: ward.id,
        wardName: ward.name,
        activeCount: 0,
        rating: 4.8,
        isActive: true,
        avatar: initials,
      });
      coveredWardIds.add(ward.id);
      idx++;
    }
  }
  return result;
}

export const ALL_DEFAULT_SUBORDINATES = buildDefaultWardSubordinates();

function ensureIssueAi(iss: MapPin): MapPin {
  const wardName = iss.wardName ?? iss.ward ?? "Ward 24 • Kuvempunagar";
  const districtName = iss.districtName ?? "Mysuru";
  const computed = analyzeCivicIssueWithAI({
    image: iss.beforeImage,
    title: iss.title,
    description: iss.description,
    category: iss.category,
    severity: iss.severity,
    rootCause: iss.rootCause,
    districtName,
    wardName,
    landmark: iss.landmark,
    lat: iss.lat,
    lng: iss.lng,
    confirmations: iss.confirmations,
    claimedExpenseInr: iss.claimedExpenseInr,
  });
  return {
    ...iss,
    wardNumber: iss.wardNumber ?? extractWardNumber(wardName),
    aiAnalysis: computed,
  };
}

export const SEEDED_MOCK_ISSUES: MapPin[] = MOCK_ISSUES.map((raw) => {
  const iss = ensureIssueAi(raw);
  const token = SEED_TOKENS[iss.id];
  if (!token) return iss;
  const sub = ALL_DEFAULT_SUBORDINATES.find((s) => s.empId === iss.assignedToId || s.wardName === iss.wardName);
  return {
    ...iss,
    assignedToMobile: sub?.mobile ?? REAL_TEST_PHONES[0],
    assignedBy: "Ananya Rao",
    assignedById: "MYS-AUTH-001",
    dispatchToken: token,
    dispatchLink: buildMagicLink(iss.ticketId, token),
    dispatchNotes:
      iss.id === "2"
        ? "Install safety barricade immediately, inspect trench closure, and upload geo-tagged after-repair photo."
        : "Fill and compact pothole with hot-mix bitumen; verify smooth lane flow before closing.",
    dispatchedAt: iss.assignedAt ?? iss.reportedAt,
  };
});

const SEEDED_DISPATCHES: FieldDispatchRecord[] = SEEDED_MOCK_ISSUES.filter(
  (iss) => !!iss.dispatchToken,
).map((iss) => ({
  id: `disp_${iss.id}`,
  ticketId: iss.ticketId,
  issueId: iss.id,
  title: iss.title,
  category: iss.category,
  districtName: iss.districtName ?? "Mysuru",
  wardNumber: iss.wardNumber ?? extractWardNumber(iss.wardName),
  wardName: iss.wardName ?? "Ward 24 • Kuvempunagar",
  landmark: iss.landmark,
  lat: iss.lat,
  lng: iss.lng,
  deadline: iss.deadline ?? new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
  priority: iss.priority ?? "normal",
  subordinateName: iss.assignedTo ?? "Vikram S.",
  subordinateEmpId: iss.assignedToId ?? "MYS-WD24-JE",
  subordinateMobile: iss.assignedToMobile ?? REAL_TEST_PHONES[0],
  authorityName: iss.assignedBy ?? "Ananya Rao",
  authorityEmpId: iss.assignedById ?? "MYS-AUTH-001",
  instructions: iss.dispatchNotes,
  aiWorkers: iss.aiAnalysis?.workforce.totalWorkers,
  aiMaterialsText: iss.aiAnalysis?.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
  aiBudgetInr: iss.aiAnalysis?.estimatedTotalCostInr,
  aiPermanentFix: iss.aiAnalysis?.permanentFixPlan,
  token: iss.dispatchToken!,
  magicLink: iss.dispatchLink!,
  dispatchedAt: iss.dispatchedAt ?? iss.reportedAt,
}));

function normalizeStamp(officer: string | OfficerStamp): OfficerStamp {
  return typeof officer === "string" ? { name: officer } : officer;
}

function formatStampLabel(officer: OfficerStamp): string {
  return officer.empId ? `${officer.name} (${officer.empId})` : officer.name;
}

interface IssueCtx {
  isHydrated: boolean;
  issues: MapPin[];
  fieldStaff: Subordinate[];
  getSubordinateForWard: (districtId?: string, wardId?: string, wardName?: string) => Subordinate | undefined;
  upsertWardSubordinate: (
    input: UpsertWardSubordinateInput,
  ) => { ok: true; member: Subordinate } | { ok: false; error: string };
  enrollFieldStaff: (
    input: EnrollFieldStaffInput,
  ) => { ok: true; member: Subordinate } | { ok: false; error: string };
  toggleFieldStaffStatus: (id: string) => void;
  getStaffActiveCount: (empId: string) => number;
  getStaffRating: (staff: Subordinate) => number;
  dispatches: FieldDispatchRecord[];
  activeTokens: Record<string, StoredDispatchTokenEntry>;
  latestDispatch: FieldDispatchRecord | null;
  clearLatestDispatch: () => void;
  updateDispatchDelivery: (dispatchId: string, simulated: boolean, message: string) => void;
  lastSubmittedIssueId: string | null;
  clearLastSubmittedIssue: () => void;
  confirmIssue: (id: string, userKey?: string) => void;
  getUserConfirmedIds: (userKey?: string) => string[];
  addComment: (ticketIdOrId: string, authorName: string, authorPhone: string | undefined, text: string) => void;
  addIssueComment: (id: string, authorName: string, text: string, authorPhone?: string) => void;
  submitNewIssue: (issue: MapPin) => MapPin;
  deleteIssue: (id: string, requesterPhone?: string, requesterId?: string) => boolean;
  refreshAiAnalysis: (id: string) => void;
  citizenVerify: (
    id: string,
    reopen: boolean,
    citizenName: string,
    rating?: number,
    feedback?: string,
    requesterPhone?: string,
    requesterId?: string,
  ) => void;
  assignIssue: (
    id: string,
    sub: Subordinate,
    deadline: string,
    priority: IssuePriority,
    authority?: string | OfficerStamp,
    instructions?: string,
    lang?: WorkOrderLang,
  ) => FieldDispatchRecord | null;
  registerTokenIssue: (token: string, expectedSlug: string) => MapPin | null;
  approveProof: (id: string, authority: string | OfficerStamp) => void;
  rejectProof: (id: string, note: string, authority: string | OfficerStamp) => void;
  acknowledgeIssue: (id: string, officer: string | OfficerStamp, eta?: string) => void;
  submitProof: (
    id: string,
    afterImage: string,
    fieldNotes: string,
    officer: string | OfficerStamp,
    proofLat?: number,
    proofLng?: number,
    claimedExpenseInr?: number,
    expenseBillNote?: string,
    expenseReceipts?: { name: string; dataUrl: string }[],
  ) => void;
  reportDelay: (
    id: string,
    reason: string,
    extraHours: number,
    extraTimeLabel: string,
    official: string | OfficerStamp,
    role: "authority" | "subordinate",
  ) => void;
  findIssueBySlug: (slug: string) => MapPin | undefined;
  ensureCitySeedIssues: (districtId: string, wardId?: string, wardName?: string, districtName?: string) => void;
  clearAllIssues: () => void;
  updateReporterIdentity: (oldMobile: string, newMobile: string, newName: string) => void;
}

const Ctx = createContext<IssueCtx>({
  isHydrated: false,
  issues: SEEDED_MOCK_ISSUES,
  fieldStaff: ALL_DEFAULT_SUBORDINATES,
  getSubordinateForWard: () => undefined,
  upsertWardSubordinate: () => ({ ok: false, error: "Not initialized" }),
  enrollFieldStaff: () => ({ ok: false, error: "Not initialized" }),
  toggleFieldStaffStatus: () => {},
  getStaffActiveCount: () => 0,
  getStaffRating: (s) => s.rating,
  dispatches: SEEDED_DISPATCHES,
  activeTokens: SEEDED_ACTIVE_TOKENS,
  latestDispatch: null,
  clearLatestDispatch: () => {},
  updateDispatchDelivery: () => {},
  lastSubmittedIssueId: null,
  clearLastSubmittedIssue: () => {},
  confirmIssue: () => {},
  getUserConfirmedIds: () => [],
  addComment: () => {},
  addIssueComment: () => {},
  submitNewIssue: (issue) => issue,
  deleteIssue: () => false,
  refreshAiAnalysis: () => {},
  citizenVerify: () => {},
  assignIssue: () => null,
  approveProof: () => {},
  rejectProof: () => {},
  acknowledgeIssue: () => {},
  submitProof: () => {},
  reportDelay: () => {},
  registerTokenIssue: () => null,
  findIssueBySlug: () => undefined,
  ensureCitySeedIssues: () => {},
  clearAllIssues: () => {},
  updateReporterIdentity: () => {},
});

export function IssueProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [issues, setIssues] = useState<MapPin[]>(SEEDED_MOCK_ISSUES);
  const [fieldStaff, setFieldStaff] = useState<Subordinate[]>(ALL_DEFAULT_SUBORDINATES);
  const [dispatches, setDispatches] = useState<FieldDispatchRecord[]>(SEEDED_DISPATCHES);
  const [activeTokens, setActiveTokens] = useState<Record<string, StoredDispatchTokenEntry>>(SEEDED_ACTIVE_TOKENS);
  const [userConfirms, setUserConfirms] = useState<Record<string, string[]>>({});
  const [latestDispatch, setLatestDispatch] = useState<FieldDispatchRecord | null>(null);
  const [lastSubmittedIssueId, setLastSubmittedIssueId] = useState<string | null>(null);

  const issuesRef = useRef<MapPin[]>(issues);
  issuesRef.current = issues;

  /** Fire-and-forget: push a single updated issue to the server API */
  const patchIssueToServer = (issue: MapPin) => {
    void fetch("/api/issues", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(issue),
    }).catch(() => {/* non-fatal */});
  };
  const fieldStaffRef = useRef<Subordinate[]>(fieldStaff);
  fieldStaffRef.current = fieldStaff;
  const dispatchesRef = useRef<FieldDispatchRecord[]>(dispatches);
  dispatchesRef.current = dispatches;
  const activeTokensRef = useRef<Record<string, StoredDispatchTokenEntry>>(activeTokens);
  activeTokensRef.current = activeTokens;
  const userConfirmsRef = useRef<Record<string, string[]>>(userConfirms);
  userConfirmsRef.current = userConfirms;
  const hydratedRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { addNotification, removeNotificationsForIssue } = useNotifications();

  // Hydrate shared state from localStorage so magic links & logins stay synced across reloads/tabs
  useEffect(() => {
    if (typeof window === "undefined") return;

    const sanitizeStoredIssues = (parsed: MapPin[]): MapPin[] => {
      // Strip any old seed-reporter phone numbers that shouldn't appear as "mine"
      return parsed.map((item) => {
        if (item.reporterId?.startsWith("seed_comm_")) {
          return { ...item, isMine: false };
        }
        return item;
      });
    };

    const syncFromStorage = () => {
      try {
        const savedIssues = window.localStorage.getItem(STORAGE_ISSUES_KEY);
        if (savedIssues) {
          const parsed = JSON.parse(savedIssues) as MapPin[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            const merged = sanitizeStoredIssues(parsed);
            issuesRef.current = merged;
            setIssues(merged);
          }
        }
        const savedStaff =
          window.localStorage.getItem(STORAGE_STAFF_KEY) ??
          window.localStorage.getItem(LEGACY_STORAGE_STAFF_KEY);
        if (savedStaff) {
          const parsedS = JSON.parse(savedStaff) as Subordinate[];
          if (Array.isArray(parsedS) && parsedS.length > 0) {
            const parsedWardIds = new Set(parsedS.map((s) => s.wardId));
            const missingWards = ALL_DEFAULT_SUBORDINATES.filter((s) => !parsedWardIds.has(s.wardId));
            const mergedStaff = [...parsedS, ...missingWards];
            fieldStaffRef.current = mergedStaff;
            setFieldStaff(mergedStaff);
            writeJsonStorage(STORAGE_STAFF_KEY, mergedStaff);
          }
        }
        const savedDispatches = window.localStorage.getItem(STORAGE_DISPATCHES_KEY);
        if (savedDispatches) {
          const parsedD = JSON.parse(savedDispatches) as FieldDispatchRecord[];
          if (Array.isArray(parsedD) && parsedD.length > 0) {
            dispatchesRef.current = parsedD;
            setDispatches(parsedD);
          }
        }
        const savedTokens = window.localStorage.getItem(STORAGE_ACTIVE_TOKENS_KEY);
        if (savedTokens) {
          const parsedT = JSON.parse(savedTokens) as Record<string, StoredDispatchTokenEntry>;
          if (parsedT && typeof parsedT === "object") {
            const mergedT = { ...SEEDED_ACTIVE_TOKENS, ...parsedT };
            activeTokensRef.current = mergedT;
            setActiveTokens(mergedT);
          }
        }
        const savedConfirms = window.localStorage.getItem(STORAGE_USER_CONFIRMS_KEY);
        if (savedConfirms) {
          const parsedC = JSON.parse(savedConfirms) as Record<string, string[]>;
          if (parsedC && typeof parsedC === "object") {
            userConfirmsRef.current = parsedC;
            setUserConfirms(parsedC);
          }
        }
      } catch {
        // Ignore storage read errors
      }
    };

    syncFromStorage();
    hydratedRef.current = true;
    setIsHydrated(true);

    // ── Server-side cross-device sync ──────────────────────────────────────
    const syncWithServer = async () => {
      try {
        const res = await fetch("/api/issues");
        if (!res.ok) return;
        const data = (await res.json()) as {
          issues: MapPin[];
          wardOfficers?: Subordinate[];
          profiles?: Record<string, unknown>[];
          storage?: string;
        };
        if (!Array.isArray(data.issues)) return;

        // Merge: for each server issue, latest updatedAt wins
        const serverMap = new Map<string, MapPin>(data.issues.map((i) => [i.id, i]));
        const localMap  = new Map<string, MapPin>(issuesRef.current.map((i) => [i.id, i]));

        // Build merged set
        const merged: MapPin[] = [];
        const seen = new Set<string>();
        for (const local of issuesRef.current) {
          const server = serverMap.get(local.id);
          if (!server) { merged.push(local); seen.add(local.id); continue; }
          const lt = local.updatedAt ? new Date(local.updatedAt).getTime()
                                     : new Date(local.reportedAt).getTime();
          const st = server.updatedAt ? new Date(server.updatedAt).getTime()
                                      : new Date(server.reportedAt).getTime();
          merged.push(st > lt ? server : local);
          seen.add(local.id);
        }
        for (const [id, srv] of Array.from(serverMap.entries())) {
          if (!seen.has(id) && !localMap.has(id)) {
            merged.push(srv);
          }
        }

        // Only update state if anything actually changed (avoid spurious re-renders)
        const changed = merged.some((m) => {
          const cur = localMap.get(m.id);
          if (!cur) return true;
          const mt = m.updatedAt ?? m.reportedAt;
          const ct = cur.updatedAt ?? cur.reportedAt;
          return mt !== ct;
        }) || merged.length !== issuesRef.current.length;

        if (changed) {
          issuesRef.current = merged;
          setIssues(merged);
          writeJsonStorage(STORAGE_ISSUES_KEY, merged);
        }

        if (data.wardOfficers && Array.isArray(data.wardOfficers) && data.wardOfficers.length > 0) {
          // Merge server ward officers without clobbering local additions
          const localStaffMap = new Map(fieldStaffRef.current.map((s) => [s.wardId, s]));
          let staffChanged = false;
          for (const srv of data.wardOfficers) {
            if (!localStaffMap.has(srv.wardId)) {
              localStaffMap.set(srv.wardId, srv);
              staffChanged = true;
            }
          }
          if (staffChanged) {
            const mergedStaff = Array.from(localStaffMap.values());
            fieldStaffRef.current = mergedStaff;
            setFieldStaff(mergedStaff);
          }
        }
      } catch {
        // Network error — keep local state
      }
    };

    void syncWithServer();
    const pollInterval = setInterval(() => { void syncWithServer(); }, 3000);
    const onWindowFocus = () => { void syncWithServer(); };
    window.addEventListener("focus", onWindowFocus);

    // Cross-tab real-time sync whenever another tab updates localStorage
    const onStorage = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === STORAGE_ISSUES_KEY) {
          const parsed = JSON.parse(e.newValue) as MapPin[];
          if (Array.isArray(parsed)) {
            const merged = sanitizeStoredIssues(parsed);
            issuesRef.current = merged;
            setIssues(merged);
          }
        } else if (e.key === STORAGE_STAFF_KEY) {
          const parsedS = JSON.parse(e.newValue) as Subordinate[];
          if (Array.isArray(parsedS)) {
            fieldStaffRef.current = parsedS;
            setFieldStaff(parsedS);
          }
        } else if (e.key === STORAGE_DISPATCHES_KEY) {
          const parsedD = JSON.parse(e.newValue) as FieldDispatchRecord[];
          if (Array.isArray(parsedD)) {
            dispatchesRef.current = parsedD;
            setDispatches(parsedD);
          }
        } else if (e.key === STORAGE_ACTIVE_TOKENS_KEY) {
          const parsedT = JSON.parse(e.newValue) as Record<string, StoredDispatchTokenEntry>;
          if (parsedT && typeof parsedT === "object") {
            activeTokensRef.current = parsedT;
            setActiveTokens(parsedT);
          }
        } else if (e.key === STORAGE_USER_CONFIRMS_KEY) {
          const parsedC = JSON.parse(e.newValue) as Record<string, string[]>;
          if (parsedC && typeof parsedC === "object") {
            userConfirmsRef.current = parsedC;
            setUserConfirms(parsedC);
          }
        }
      } catch {
        // ignore cross-tab parse errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") { syncFromStorage(); void syncWithServer(); }
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);

    // Cross-device server polling every 4 seconds + focus sync
    let cancelled = false;
    const syncFromServer = async () => {
      if (cancelled) return;
      try {
        const res = await fetch("/api/issues", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          ok?: boolean;
          issues?: MapPin[];
          officers?: Array<Subordinate & { updatedAt?: string }>;
          dispatches?: FieldDispatchRecord[];
          activeTokens?: Record<string, StoredDispatchTokenEntry>;
          deletedIds?: string[];
        };
        if (!data.ok || cancelled) return;

        const deletedSet = new Set(data.deletedIds ?? []);
        const serverIssues = Array.isArray(data.issues) ? data.issues : [];

        // Merge server issues with local issues by id (latest updatedAt wins)
        const byId = new Map<string, MapPin>();
        for (const local of issuesRef.current) {
          if (!deletedSet.has(local.id)) byId.set(local.id, local);
        }
        for (const srv of serverIssues) {
          if (!srv?.id || deletedSet.has(srv.id)) continue;
          const curr = byId.get(srv.id);
          if (!curr || getIssueUpdatedAtMs(srv) >= getIssueUpdatedAtMs(curr)) {
            byId.set(srv.id, srv.aiAnalysis ? srv : ensureIssueAi(srv));
          }
        }
        const mergedList = Array.from(byId.values()).sort(
          (a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime(),
        );
        const currSig = issuesRef.current
          .map((i) => `${i.id}:${i.status}:${getIssueUpdatedAtMs(i)}:${i.confirmations}:${i.comments?.length ?? 0}`)
          .join("|");
        const nextSig = mergedList
          .map((i) => `${i.id}:${i.status}:${getIssueUpdatedAtMs(i)}:${i.confirmations}:${i.comments?.length ?? 0}`)
          .join("|");
        if (currSig !== nextSig) {
          issuesRef.current = mergedList;
          setIssues(mergedList);
          writeJsonStorage(STORAGE_ISSUES_KEY, mergedList);
        }

        // Merge persisted ward officers
        const serverOfficers = Array.isArray(data.officers) ? data.officers : [];
        if (serverOfficers.length > 0) {
          let staffChanged = false;
          const nextStaff = [...fieldStaffRef.current];
          for (const srvOff of serverOfficers) {
            const idx = nextStaff.findIndex(
              (s) => s.wardId === srvOff.wardId || s.empId.toUpperCase() === srvOff.empId.toUpperCase(),
            );
            if (idx === -1) {
              nextStaff.unshift(srvOff);
              staffChanged = true;
            } else {
              const localOff = nextStaff[idx] as Subordinate & { updatedAt?: string };
              const srvTs = srvOff.updatedAt ? new Date(srvOff.updatedAt).getTime() : 0;
              const locTs = localOff.updatedAt ? new Date(localOff.updatedAt).getTime() : 0;
              if (
                srvTs >= locTs &&
                (localOff.name !== srvOff.name ||
                  localOff.mobile !== srvOff.mobile ||
                  localOff.wardId !== srvOff.wardId ||
                  localOff.isActive !== srvOff.isActive)
              ) {
                nextStaff[idx] = { ...localOff, ...srvOff };
                staffChanged = true;
              }
            }
          }
          if (staffChanged) {
            fieldStaffRef.current = nextStaff;
            setFieldStaff(nextStaff);
            writeJsonStorage(STORAGE_STAFF_KEY, nextStaff);
          }
        }

        // Merge dispatches & tokens
        const serverDisps = Array.isArray(data.dispatches) ? data.dispatches : [];
        if (serverDisps.length > 0) {
          const dispMap = new Map<string, FieldDispatchRecord>();
          for (const d of dispatchesRef.current) {
            if (!deletedSet.has(d.issueId)) dispMap.set(d.issueId, d);
          }
          for (const d of serverDisps) {
            if (!deletedSet.has(d.issueId)) dispMap.set(d.issueId, d);
          }
          const nextDisps = Array.from(dispMap.values());
          if (nextDisps.length !== dispatchesRef.current.length) {
            dispatchesRef.current = nextDisps;
            setDispatches(nextDisps);
            writeJsonStorage(STORAGE_DISPATCHES_KEY, nextDisps);
          }
        }
        if (data.activeTokens && typeof data.activeTokens === "object") {
          const nextTokens = { ...activeTokensRef.current, ...data.activeTokens };
          if (Object.keys(nextTokens).length !== Object.keys(activeTokensRef.current).length) {
            activeTokensRef.current = nextTokens;
            setActiveTokens(nextTokens);
            writeJsonStorage(STORAGE_ACTIVE_TOKENS_KEY, nextTokens);
          }
        }
      } catch {
        // Offline / server unavailable -> continue with localStorage
      }
    };

    void syncFromServer();
    const pollIv = setInterval(() => void syncFromServer(), 4000);
    const onFocusSync = () => {
      syncFromStorage();
      void syncFromServer();
    };
    window.removeEventListener("focus", syncFromStorage);
    window.addEventListener("focus", onFocusSync);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const clearLatestDispatch = useCallback(() => setLatestDispatch(null), []);

  const updateDispatchDelivery = useCallback(
    (dispatchId: string, simulated: boolean, message: string) => {
      setDispatches((prev) =>
        prev.map((d) =>
          d.id === dispatchId
            ? { ...d, smsSimulated: simulated, dispatchMessage: message }
            : d,
        ),
      );
      setLatestDispatch((curr) =>
        curr && curr.id === dispatchId
          ? { ...curr, smsSimulated: simulated, dispatchMessage: message }
          : curr,
      );
    },
    [],
  );

  const clearLastSubmittedIssue = useCallback(() => {
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setLastSubmittedIssueId(null);
  }, []);

  const appendHistory = (
    issue: MapPin,
    by: string | OfficerStamp,
    role: "citizen" | "subordinate" | "authority",
    action: string,
    note?: string,
  ): MapPin["history"] => {
    const stamp = normalizeStamp(by);
    return [
      ...(issue.history ?? []),
      {
        at: new Date().toISOString(),
        by: stamp.name,
        empId: stamp.empId,
        designation: stamp.designation,
        role,
        action,
        note,
      },
    ];
  };

  /** Fire notifications to the original citizen reporter and (on proof upload) the Authority */
  const notify = useCallback((
    issue: MapPin,
    statusTo: IssueStatus,
    assignedTo?: string,
  ) => {
    const citizenMobile = issue.reporterPhone ?? issue.reportedByMobile ?? "unknown";
    if (citizenMobile !== "unknown") {
      addNotification({
        ticketId:      issue.ticketId,
        issueId:       issue.id,
        title:         issue.title,
        statusFrom:    issue.status,
        statusTo,
        kind:          "status",
        message:       statusMessage(statusTo, issue.ticketId, assignedTo),
        citizenMobile,
        actionRating:  statusTo === "pending_approval",
      });
    }
    if (statusTo === "pending_approval" && citizenMobile !== "unknown") {
      // Only unlock citizen final verification notification after Stage 2 Authority verification
    }
    if (statusTo === "proof_uploaded") {
      addNotification({
        ticketId:      issue.ticketId,
        issueId:       issue.id,
        title:         issue.title,
        statusFrom:    issue.status,
        statusTo,
        message:       `${issue.ticketId} — Stage 1 final photo submitted by ${assignedTo ?? issue.assignedTo ?? "ward officer"} for Authority review.`,
        citizenMobile: "authority",
      });
    }
    if (statusTo === "reopened") {
      addNotification({
        ticketId:      issue.ticketId,
        issueId:       issue.id,
        title:         issue.title,
        statusFrom:    issue.status,
        statusTo,
        message:       `${issue.ticketId} reopened for re-inspection.`,
        citizenMobile: "authority",
      });
    }
  }, [addNotification]);

  const confirmIssue = useCallback((id: string, userKey?: string) => {
    if (userKey) {
      const existing = userConfirmsRef.current[userKey] ?? [];
      if (existing.includes(id)) return;
      const nextConfirms = { ...userConfirmsRef.current, [userKey]: [...existing, id] };
      userConfirmsRef.current = nextConfirms;
      setUserConfirms(nextConfirms);
      writeJsonStorage(STORAGE_USER_CONFIRMS_KEY, nextConfirms);
    }

    const nowIso = new Date().toISOString();
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      const count = iss.confirmations + 1;
      const esc = getEscalatedPriority(count, iss.priority ?? "normal");
      const histNote = esc ? `Community-escalated to ${esc} (${count} confirmations)` : undefined;
      return {
        ...iss,
        confirmations: count,
        priority: esc ?? iss.priority,
        updatedAt: nowIso,
        history: [
          ...(iss.history ?? []),
          ...(histNote ? [{ at: nowIso, by: "System", role: "authority" as const, action: histNote }] : []),
        ],
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    const hypedTarget = nextIssues.find((i) => i.id === id);
    if (hypedTarget) {
      pushToIssuesApi("PATCH", { issue: hypedTarget });
    }
    if (hypedTarget && userKey) {
      addNotification({
        ticketId: hypedTarget.ticketId,
        issueId: hypedTarget.id,
        title: hypedTarget.title,
        statusFrom: hypedTarget.status,
        statusTo: hypedTarget.status,
        kind: "impact",
        pointsDelta: 5,
        message: `+5 Civic Impact Points earned for confirming ${hypedTarget.ticketId} (${hypedTarget.confirmations} total supports).`,
        citizenMobile: userKey,
      });
    }
    const ownerPhone = hypedTarget?.reporterPhone ?? hypedTarget?.reportedByMobile;
    if (hypedTarget && ownerPhone && ownerPhone !== userKey) {
      addNotification({
        ticketId: hypedTarget.ticketId,
        issueId: hypedTarget.id,
        title: hypedTarget.title,
        statusFrom: hypedTarget.status,
        statusTo: hypedTarget.status,
        kind: "impact",
        pointsDelta: 10,
        message: `+10 Civic Impact Points earned — a neighbor confirmed your report ${hypedTarget.ticketId}!`,
        citizenMobile: ownerPhone,
      });
    }
  }, [addNotification]);

  const getUserConfirmedIds = useCallback((userKey?: string) => {
    if (!userKey) return [];
    return userConfirms[userKey] ?? [];
  }, [userConfirms]);

  const addComment = useCallback((
    ticketIdOrId: string,
    authorName: string,
    authorPhone: string | undefined,
    text: string,
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const cleanTarget = ticketIdOrId.trim().toLowerCase();
    const cleanTargetNoHash = cleanTarget.replace(/^#/, "");
    const nowIso = new Date().toISOString();
    const comment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      at: nowIso,
      by: authorName.trim() || "Citizen",
      authorPhone: authorPhone?.trim() || undefined,
      text: clean,
    };
    let updatedCommentIssue: MapPin | undefined;
    const nextIssues = issuesRef.current.map((iss) => {
      const matches =
        iss.id.toLowerCase() === cleanTarget ||
        iss.ticketId.toLowerCase() === cleanTarget ||
        iss.ticketId.replace(/^#/, "").toLowerCase() === cleanTargetNoHash;
      if (!matches) return iss;
      updatedCommentIssue = {
        ...iss,
        comments: [...(iss.comments ?? []), comment],
        updatedAt: nowIso,
        history: appendHistory(iss, comment.by, "citizen", `Added community comment`, clean),
      };
      return updatedCommentIssue;
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    if (updatedCommentIssue) {
      pushToIssuesApi("PATCH", { issue: updatedCommentIssue });
    }
  }, []);

  const addIssueComment = useCallback((
    id: string,
    authorName: string,
    text: string,
    authorPhone?: string,
  ) => {
    addComment(id, authorName, authorPhone, text);
  }, [addComment]);

  const submitNewIssue = useCallback((issue: MapPin): MapPin => {
    const normalized = {
      ...normalizeNewIssue(issue, issuesRef.current),
      updatedAt: new Date().toISOString(),
    };
    const nextIssues = [normalized, ...issuesRef.current];
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    // Sync to server so other devices see it immediately
    void fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized),
    }).catch(() => {/* non-fatal */});
    setLastSubmittedIssueId(normalized.id);
    const reporterMobile = normalized.reporterPhone ?? normalized.reportedByMobile;
    if (reporterMobile) {
      addNotification({
        ticketId: normalized.ticketId,
        issueId: normalized.id,
        title: normalized.title,
        statusFrom: null,
        statusTo: "submitted",
        kind: "status",
        message: `${normalized.ticketId} submitted & routed to ${normalized.districtName ?? "Mysuru"} Authority (${normalized.wardName ?? ""}).`,
        citizenMobile: reporterMobile,
      });
      addNotification({
        ticketId: normalized.ticketId,
        issueId: normalized.id,
        title: normalized.title,
        statusFrom: null,
        statusTo: "submitted",
        kind: "impact",
        pointsDelta: 50,
        message: `+50 Civic Impact Points awarded for reporting ${normalized.ticketId}!`,
        citizenMobile: reporterMobile,
      });
    }
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setLastSubmittedIssueId((curr) => (curr === normalized.id ? null : curr));
    }, 12000);
    return normalized;
  }, [addNotification]);

  const deleteIssue = useCallback((
    id: string,
    requesterPhone?: string,
    requesterId?: string,
  ): boolean => {
    const target = issuesRef.current.find((i) => i.id === id);
    if (!target || target.status === "resolved") return false;
    if (!isIssueOwnedByUser(target, requesterPhone, requesterId)) return false;

    const nextIssues = issuesRef.current.filter((i) => i.id !== id);
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);

    const nextDispatches = dispatchesRef.current.filter((d) => d.issueId !== id);
    dispatchesRef.current = nextDispatches;
    setDispatches(nextDispatches);
    writeJsonStorage(STORAGE_DISPATCHES_KEY, nextDispatches);

    const slugKey = ticketSlug(target.ticketId).toUpperCase();
    if (activeTokensRef.current[slugKey]) {
      const nextTokens = { ...activeTokensRef.current };
      delete nextTokens[slugKey];
      activeTokensRef.current = nextTokens;
      setActiveTokens(nextTokens);
      writeJsonStorage(STORAGE_ACTIVE_TOKENS_KEY, nextTokens);
    }

    removeNotificationsForIssue(id);
    pushToIssuesApi("PATCH", { action: "delete_issue", id });
    setLatestDispatch((curr) => (curr?.issueId === id ? null : curr));
    setLastSubmittedIssueId((curr) => (curr === id ? null : curr));
    return true;
  }, [removeNotificationsForIssue]);

  const refreshAiAnalysis = useCallback((id: string) => {
    const nextIssues = issuesRef.current.map((iss) =>
      iss.id === id ? ensureIssueAi(iss) : iss,
    );
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
  }, []);

  const citizenVerify = useCallback((
    id: string, reopen: boolean, citizenName: string,
    rating?: number, feedback?: string,
    requesterPhone?: string, requesterId?: string,
  ) => {
    const target = issuesRef.current.find((i) => i.id === id);
    // Strict Triple-Sign-Off Gate: Citizen closure unlocks ONLY after Stage 2 (pending_approval) with afterImage + owner match
    if (!target || target.status !== "pending_approval" || !target.afterImage?.trim()) return;
    if ((requesterPhone || requesterId) && !isIssueOwnedByUser(target, requesterPhone, requesterId)) {
      return;
    }

    const nowIso = new Date().toISOString();
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      const newStatus: IssueStatus = reopen ? "reopened" : "resolved";
      return {
        ...iss,
        status: newStatus,
        resolvedAt: reopen ? undefined : nowIso,
        resolvedBy: reopen ? undefined : (iss.authorityVerifiedBy ?? iss.resolvedBy),
        resolvedById: reopen ? undefined : (iss.authorityVerifiedById ?? iss.resolvedById),
        completionDate: reopen ? undefined : nowIso.slice(0, 10),
        citizenRating: reopen ? undefined : rating,
        citizenFeedback: feedback,
        ratedAt: reopen ? undefined : nowIso,
        updatedAt: nowIso,
        history: appendHistory(
          iss, citizenName, "citizen",
          reopen
            ? `Stage 3 Citizen Reopened — work incomplete${feedback ? `: ${feedback}` : ""}`
            : `Stage 3 Citizen Confirmed Fix (${rating ? `${rating}/5 stars` : "verified"}) — Triple Sign-Off Closed`,
        ),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    const syncedIssue = nextIssues.find((i) => i.id === id);
    if (syncedIssue) pushToIssuesApi("PATCH", { issue: syncedIssue });
    notify(target, reopen ? "reopened" : "resolved");
    const verifiedIssue = nextIssues.find((i) => i.id === id);
    if (verifiedIssue) patchIssueToServer(verifiedIssue);
    if (!reopen) {
      const ownerMobile = target.reporterPhone ?? target.reportedByMobile ?? requesterPhone;
      if (ownerMobile) {
        addNotification({
          ticketId: target.ticketId,
          issueId: target.id,
          title: target.title,
          statusFrom: "pending_approval",
          statusTo: "resolved",
          kind: "impact",
          pointsDelta: 40,
          message: `+40 Civic Impact Points awarded for verifying & closing ${target.ticketId}!`,
          citizenMobile: ownerMobile,
        });
      }
    }
  }, [notify, addNotification]);

  const assignIssue = useCallback((
    id: string,
    sub: Subordinate,
    deadline: string,
    priority: IssuePriority,
    authority: string | OfficerStamp = "Ward Supervisor",
    instructions?: string,
    lang: WorkOrderLang = "en",
  ): FieldDispatchRecord | null => {
    const target = issuesRef.current.find((i) => i.id === id);
    if (!target) return null;

    const stamp = normalizeStamp(authority);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const districtName = target.districtName ?? sub.districtName ?? "Mysuru";
    const wardName = target.wardName ?? sub.wardName;
    const wardNumber = target.wardNumber ?? extractWardNumber(wardName);
    const token = createDispatchToken({
      ticketId: target.ticketId,
      issueId: target.id,
      title: target.title,
      category: target.category,
      severity: target.severity,
      priority,
      districtId: target.districtId ?? sub.districtId,
      district: districtName,
      wardId: target.wardId ?? sub.wardId,
      ward: wardName,
      landmark: target.landmark,
      lat: target.lat,
      lng: target.lng,
      subordinateName: sub.name,
      subordinateEmpId: sub.empId,
      subordinatePhone: sub.mobile,
      authorityName: stamp.name,
      authorityEmpId: stamp.empId,
      deadline,
      instructions: instructions?.trim() || undefined,
      lang,
      issuedAt: nowIso,
      ts: nowMs,
    });
    const magicLink = buildMagicLink(target.ticketId, token);

    const ai = target.aiAnalysis ?? ensureIssueAi(target).aiAnalysis;
    const record: FieldDispatchRecord = {
      id: `disp_${nowMs}`,
      ticketId: target.ticketId,
      issueId: target.id,
      title: target.title,
      category: target.category,
      districtName,
      wardNumber,
      wardName,
      landmark: target.landmark,
      lat: target.lat,
      lng: target.lng,
      deadline,
      priority,
      subordinateName: sub.name,
      subordinateEmpId: sub.empId,
      subordinateMobile: sub.mobile,
      authorityName: stamp.name,
      authorityEmpId: stamp.empId,
      instructions: instructions?.trim() || undefined,
      aiWorkers: ai?.workforce.totalWorkers,
      aiMaterialsText: ai?.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
      aiBudgetInr: ai?.estimatedTotalCostInr,
      aiPermanentFix: ai?.permanentFixPlan,
      token,
      magicLink,
      dispatchLang: lang,
      dispatchedAt: nowIso,
    };

    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "assigned" as IssueStatus,
        assignedWard: wardName,
        assignedTo: sub.name,
        assignedToId: sub.empId,
        assignedToMobile: sub.mobile,
        assignedSubordinateId: sub.empId,
        assignedSubordinateName: sub.name,
        assignedSubordinatePhone: sub.mobile,
        assignedBy: stamp.name,
        assignedById: stamp.empId,
        dispatchToken: token,
        dispatchLink: magicLink,
        dispatchNotes: instructions?.trim() || iss.dispatchNotes,
        dispatchedAt: nowIso,
        deadline,
        priority,
        assignedAt: nowIso,
        updatedAt: nowIso,
        history: appendHistory(
          iss,
          stamp,
          "authority",
          `Assigned to ${sub.name} (${sub.empId}) & SMS magic link dispatched to ${sub.mobile} by ${formatStampLabel(stamp)} · Priority: ${priority} · Deadline: ${deadline}`,
          instructions?.trim() ? `Instructions: ${instructions.trim()}` : undefined,
        ),
      };
    });

    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);

    const nextDispatches = [record, ...dispatchesRef.current.filter((d) => d.issueId !== id)];
    dispatchesRef.current = nextDispatches;
    setDispatches(nextDispatches);
    writeJsonStorage(STORAGE_DISPATCHES_KEY, nextDispatches);

    const slugKey = ticketSlug(target.ticketId).toUpperCase();
    const tokenEntry = { token, ticketId: target.ticketId, issuedAt: nowIso };
    const nextTokens = {
      ...activeTokensRef.current,
      [slugKey]: tokenEntry,
    };
    activeTokensRef.current = nextTokens;
    setActiveTokens(nextTokens);
    writeJsonStorage(STORAGE_ACTIVE_TOKENS_KEY, nextTokens);

    const updatedIssue = nextIssues.find((i) => i.id === id);
    if (updatedIssue) {
      pushToIssuesApi("PATCH", { issue: updatedIssue, dispatch: record, tokenEntry });
    }

    setLatestDispatch(record);

    // Sync assignment to server
    const assignedIssue = nextIssues.find((i) => i.id === id);
    if (assignedIssue) {
      void fetch("/api/issues", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assignedIssue),
      }).catch(() => {/* non-fatal */});
    }

    notify(target, "assigned", sub.name);
    return record;
  }, [notify]);

  const approveProof = useCallback((id: string, authority: string | OfficerStamp) => {
    const target = issuesRef.current.find((i) => i.id === id);
    if (!target || target.status !== "proof_uploaded" || !target.afterImage?.trim()) return;
    const stamp = normalizeStamp(authority);
    const nowIso = new Date().toISOString();
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        // Stage 2 Authority Verification -> moves to Pending Citizen Confirmation (never closes prematurely)
        status: "pending_approval" as IssueStatus,
        approvalDate: nowIso.slice(0, 10),
        authorityVerifiedAt: nowIso,
        authorityVerifiedBy: stamp.name,
        authorityVerifiedById: stamp.empId,
        history: appendHistory(
          iss,
          stamp,
          "authority",
          `Stage 2 Authority Verified & Finished by ${formatStampLabel(stamp)} — awaiting Citizen final confirmation`,
        ),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    notify(target, "pending_approval");
    const approvedIssue = nextIssues.find((i) => i.id === id);
    if (approvedIssue) patchIssueToServer(approvedIssue);
  }, [notify]);

  const rejectProof = useCallback((id: string, note: string, authority: string | OfficerStamp) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(authority);
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "reopened" as IssueStatus,
        rejectionNote: note,
        afterImage: undefined,
        history: appendHistory(iss, stamp, "authority",
          `Proof rejected by ${formatStampLabel(stamp)} — sent back for rework`, note),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    if (target) notify(target, "reopened");
    const rejectedIssue = nextIssues.find((i) => i.id === id);
    if (rejectedIssue) patchIssueToServer(rejectedIssue);
  }, [notify]);

  const acknowledgeIssue = useCallback((id: string, officer: string | OfficerStamp, eta?: string) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(officer);
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "work_in_progress" as IssueStatus,
        workStartedAt: new Date().toISOString(),
        history: appendHistory(iss, stamp, "subordinate",
          `Acknowledged via mobile field link by ${formatStampLabel(stamp)}${eta ? ` · ETA: ${eta}` : ""}`),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    if (target) notify(target, "work_in_progress");
    const ackedIssue = nextIssues.find((i) => i.id === id);
    if (ackedIssue) patchIssueToServer(ackedIssue);
  }, [notify]);

  const submitProof = useCallback((
    id: string,
    afterImage: string,
    fieldNotes: string,
    officer: string | OfficerStamp,
    proofLat?: number,
    proofLng?: number,
    claimedExpenseInr?: number,
    expenseBillNote?: string,
    expenseReceipts?: { name: string; dataUrl: string }[],
  ) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(officer);
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      let proofGeoVerified: boolean | undefined;
      let proofGeoDistanceM: number | undefined;
      if (proofLat !== undefined && proofLng !== undefined) {
        const R = 6_371_000;
        const f1 = (iss.lat * Math.PI) / 180;
        const f2 = (proofLat * Math.PI) / 180;
        const df = ((proofLat - iss.lat) * Math.PI) / 180;
        const dl = ((proofLng - iss.lng) * Math.PI) / 180;
        const a  = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
        const d  = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        proofGeoDistanceM = Math.round(d);
        proofGeoVerified  = d <= 300;
      }
      const baseAi = iss.aiAnalysis ?? ensureIssueAi(iss).aiAnalysis!;
      const validClaim = typeof claimedExpenseInr === "number" && Number.isFinite(claimedExpenseInr) && claimedExpenseInr > 0
        ? Math.round(claimedExpenseInr)
        : iss.claimedExpenseInr;
      const mergedReceipts =
        expenseReceipts && expenseReceipts.length > 0
          ? expenseReceipts
          : iss.expenseReceipts;
      const updatedAudit = evaluateFundMisuse(baseAi.estimatedTotalCostInr, validClaim, {
        issueId: iss.id,
        expenseBillNote: expenseBillNote?.trim() || iss.expenseBillNote,
        afterImage,
        allIssues: issuesRef.current,
      });

      return {
        ...iss,
        status: "proof_uploaded" as IssueStatus,
        afterImage,
        fieldNotes,
        claimedExpenseInr: validClaim,
        expenseBillNote: expenseBillNote?.trim() || iss.expenseBillNote,
        expenseReceipts: mergedReceipts,
        aiAnalysis: { ...baseAi, fundMisuseAudit: updatedAudit },
        proofSubmittedAt: new Date().toISOString(),
        proofLat,
        proofLng,
        proofGeoVerified,
        proofGeoDistanceM,
        history: appendHistory(
          iss,
          stamp,
          "subordinate",
          `Stage 1 Final Photo & Field Report submitted by ${formatStampLabel(stamp)} — pending Authority verification`,
          validClaim ? `Claimed Expense: ₹${validClaim.toLocaleString("en-IN")} (${updatedAudit.status.toUpperCase()})` : undefined,
        ),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    if (target) notify(target, "proof_uploaded", stamp.name);
    const proofIssue = nextIssues.find((i) => i.id === id);
    if (proofIssue) patchIssueToServer(proofIssue);
  }, [notify]);

  const reportDelay = useCallback((
    id: string,
    reason: string,
    extraHours: number,
    extraTimeLabel: string,
    official: string | OfficerStamp,
    role: "authority" | "subordinate",
  ) => {
    const cleanReason = reason.trim();
    if (!cleanReason || extraHours <= 0) return;
    const target = issuesRef.current.find((i) => i.id === id);
    if (!target || target.status === "resolved") return;

    const stamp = normalizeStamp(official);
    const nowIso = new Date().toISOString();
    const roleLabel = role === "authority" ? "District Authority" : "Ward Subordinate";

    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      const baseDeadlineMs = iss.deadline
        ? new Date(`${iss.deadline}T23:59:59`).getTime()
        : Date.now() + 2 * 86_400_000;
      const safeBase = Number.isFinite(baseDeadlineMs) ? baseDeadlineMs : Date.now();
      const updatedDeadline = new Date(safeBase + extraHours * 3_600_000).toISOString().slice(0, 10);
      const entry = {
        id: `dly_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        at: nowIso,
        by: stamp.name,
        empId: stamp.empId,
        role,
        reason: cleanReason,
        extraHours,
        extraTimeLabel,
      };
      return {
        ...iss,
        deadline: updatedDeadline,
        extraTimeHours: (iss.extraTimeHours ?? 0) + extraHours,
        extraTimeLabel,
        delayReason: cleanReason,
        delayUpdatedAt: nowIso,
        delayUpdatedBy: stamp.name,
        delayUpdatedByRole: role,
        delayReports: [entry, ...(iss.delayReports ?? [])],
        history: appendHistory(
          iss,
          stamp,
          role,
          `Official Delay / Time Extension (${extraTimeLabel}) by ${formatStampLabel(stamp)}`,
          cleanReason,
        ),
      };
    });

    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
    const delayedIssue = nextIssues.find((i) => i.id === id);
    if (delayedIssue) patchIssueToServer(delayedIssue);

    const citizenMobile = target.reporterPhone ?? target.reportedByMobile;
    if (citizenMobile) {
      addNotification({
        ticketId: target.ticketId,
        issueId: target.id,
        title: target.title,
        statusFrom: target.status,
        statusTo: target.status,
        kind: "delay",
        extraTimeLabel,
        officialName: stamp.name,
        officialRole: role,
        message: `${target.ticketId} — Official Delay Update from ${stamp.name} (${roleLabel}): "${cleanReason}" · Extra time needed: ${extraTimeLabel}.`,
        citizenMobile,
      });
    }
  }, [addNotification]);

  const getSubordinateForWard = useCallback((
    districtId?: string,
    wardId?: string,
    wardName?: string,
  ): Subordinate | undefined => {
    const active = fieldStaffRef.current.filter((s) => s.isActive);
    const pool = active.length > 0 ? active : fieldStaffRef.current;
    if (wardId) {
      const byWardId = pool.find((s) => s.wardId === wardId);
      if (byWardId) return byWardId;
    }
    if (wardName) {
      const norm = wardName.trim().toLowerCase();
      const byName = pool.find((s) => s.wardName.trim().toLowerCase() === norm);
      if (byName) return byName;
      const num = extractWardNumber(wardName);
      const byNum = pool.find(
        (s) => (!districtId || s.districtId === districtId) && extractWardNumber(s.wardName) === num,
      );
      if (byNum) return byNum;
    }
    if (districtId) {
      return pool.find((s) => s.districtId === districtId);
    }
    return pool[0];
  }, []);

  const upsertWardSubordinate = useCallback((input: UpsertWardSubordinateInput) => {
    const cleanName = input.name.trim();
    const cleanEmpId = input.empId.trim().toUpperCase();
    const cleanMobile = sanitizeTenDigitMobile(input.mobile);
    if (!cleanName) return { ok: false as const, error: "Subordinate name is required." };
    if (!cleanEmpId) return { ok: false as const, error: "Staff ID is required." };
    if (!cleanMobile) return { ok: false as const, error: "Enter a valid 10-digit Indian mobile number." };

    const wardNo = extractWardNumber(input.wardName);
    const avatar =
      cleanName
        .split(/\s+/)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("")
        .slice(0, 2) || "JE";

    const existingIdx = fieldStaffRef.current.findIndex(
      (s) => s.wardId === input.wardId || s.wardName.toLowerCase() === input.wardName.trim().toLowerCase(),
    );

    let savedMember: Subordinate;
    let nextStaff: Subordinate[];

    if (existingIdx >= 0) {
      const curr = fieldStaffRef.current[existingIdx];
      savedMember = {
        ...curr,
        name: cleanName,
        empId: cleanEmpId,
        mobile: cleanMobile,
        designation: input.designation?.trim() || curr.designation || `Ward ${wardNo} Dedicated Field Engineer`,
        department: input.department ?? curr.department,
        districtId: input.districtId,
        districtName: input.districtName,
        wardNumber: wardNo,
        wardId: input.wardId,
        wardName: input.wardName,
        isActive: input.isActive ?? true,
        avatar,
      };
      nextStaff = fieldStaffRef.current.map((s, idx) => (idx === existingIdx ? savedMember : s));
    } else {
      savedMember = {
        id: `ward_sub_${input.wardId}_${Date.now()}`,
        name: cleanName,
        empId: cleanEmpId,
        mobile: cleanMobile,
        designation: input.designation?.trim() || `Ward ${wardNo} Dedicated Field Engineer`,
        department: input.department ?? "Road Maintenance",
        districtId: input.districtId,
        districtName: input.districtName,
        wardNumber: wardNo,
        wardId: input.wardId,
        wardName: input.wardName,
        activeCount: 0,
        rating: 4.8,
        isActive: input.isActive ?? true,
        avatar,
      };
      nextStaff = [savedMember, ...fieldStaffRef.current];
    }

    fieldStaffRef.current = nextStaff;
    setFieldStaff(nextStaff);
    writeJsonStorage(STORAGE_STAFF_KEY, nextStaff);

    // Propagate edited Ward Officer name/phone to active tickets & dispatches for this ward/empId
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.status === "resolved") return iss;
      const matchesWard =
        iss.wardId === savedMember.wardId ||
        (iss.wardName && iss.wardName.trim().toLowerCase() === savedMember.wardName.trim().toLowerCase());
      const matchesOfficer = iss.assignedToId === savedMember.empId || iss.assignedSubordinateId === savedMember.empId;
      if (!matchesWard && !matchesOfficer) return iss;
      if (iss.status === "submitted" && !iss.assignedTo) return iss;
      return {
        ...iss,
        assignedTo: savedMember.name,
        assignedToId: savedMember.empId,
        assignedToMobile: savedMember.mobile,
        assignedSubordinateId: savedMember.empId,
        assignedSubordinateName: savedMember.name,
        assignedSubordinatePhone: savedMember.mobile,
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);

    const nextDisps = dispatchesRef.current.map((d) =>
      d.wardName.trim().toLowerCase() === savedMember.wardName.trim().toLowerCase() ||
      d.subordinateEmpId === savedMember.empId
        ? {
            ...d,
            subordinateName: savedMember.name,
            subordinateEmpId: savedMember.empId,
            subordinateMobile: savedMember.mobile,
          }
        : d,
    );
    dispatchesRef.current = nextDisps;
    setDispatches(nextDisps);
    writeJsonStorage(STORAGE_DISPATCHES_KEY, nextDisps);

    // Push officer update to server so other devices see the change
    void fetch("/api/issues", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upsert_officer", wardOfficer: savedMember }),
    }).catch(() => {/* non-fatal */});

    return { ok: true as const, member: savedMember };
  }, []);

  const enrollFieldStaff = useCallback((input: EnrollFieldStaffInput) => {
    const cleanName = input.name.trim();
    const cleanEmpId = input.empId.trim().toUpperCase();
    const cleanMobile = input.mobile.replace(/\D/g, "");
    const cleanDesignation = input.designation.trim() || "Field Officer";

    if (!cleanName) return { ok: false as const, error: "Officer full name is required." };
    if (!cleanEmpId) return { ok: false as const, error: "Staff ID (e.g., MCC-FLD-106) is required." };
    if (!/^\d{10}$/.test(cleanMobile)) {
      return { ok: false as const, error: "Enter a valid 10-digit mobile number." };
    }
    if (fieldStaffRef.current.some((s) => s.empId.toUpperCase() === cleanEmpId)) {
      return { ok: false as const, error: `Staff ID ${cleanEmpId} is already enrolled.` };
    }

    const avatar = cleanName
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 2) || "FO";

    const member: Subordinate = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      empId: cleanEmpId,
      mobile: cleanMobile,
      designation: cleanDesignation,
      department: input.department,
      wardId: input.wardId || "mys_03",
      wardName: input.wardName || "Ward 24 • Kuvempunagar",
      activeCount: 0,
      rating: 4.8,
      isActive: true,
      avatar,
    };

    const nextStaff = [member, ...fieldStaffRef.current];
    fieldStaffRef.current = nextStaff;
    setFieldStaff(nextStaff);
    writeJsonStorage(STORAGE_STAFF_KEY, nextStaff);
    void fetch("/api/issues", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upsert_officer", wardOfficer: member }),
    }).catch(() => {/* non-fatal */});
    return { ok: true as const, member };
  }, []);

  const toggleFieldStaffStatus = useCallback((id: string) => {
    const nextStaff = fieldStaffRef.current.map((s) =>
      s.id === id ? { ...s, isActive: !s.isActive } : s,
    );
    fieldStaffRef.current = nextStaff;
    setFieldStaff(nextStaff);
    writeJsonStorage(STORAGE_STAFF_KEY, nextStaff);
  }, []);

  const getStaffActiveCount = useCallback((empId: string) => {
    const activeStatuses: IssueStatus[] = [
      "assigned",
      "under_inspection",
      "work_in_progress",
      "proof_uploaded",
      "pending_approval",
      "reopened",
    ];
    return issues.filter(
      (i) => i.assignedToId === empId && activeStatuses.includes(i.status),
    ).length;
  }, [issues]);

  const getStaffRating = useCallback((staff: Subordinate) => {
    const rated = issues
      .filter((i) => i.assignedToId === staff.empId && typeof i.citizenRating === "number")
      .map((i) => i.citizenRating as number);
    if (rated.length === 0) return staff.rating;
    const sum = staff.rating * 3 + rated.reduce((a, b) => a + b, 0);
    return Number((sum / (3 + rated.length)).toFixed(1));
  }, [issues]);

  const findIssueBySlug = useCallback((slug: string) => {
    const clean = decodeURIComponent(slug).replace(/^#/, "").trim().toLowerCase();
    return issuesRef.current.find(
      (i) => ticketSlug(i.ticketId).toLowerCase() === clean || i.id.toLowerCase() === clean,
    );
  }, []);

  const registerTokenIssue = useCallback((token: string, expectedSlug: string): MapPin | null => {
    const payload = parseDispatchToken(token, expectedSlug);
    const cleanSlugKey = decodeURIComponent(expectedSlug).replace(/^#/, "").trim().toUpperCase();
    const persistedEntry = activeTokensRef.current[cleanSlugKey];
    if (!payload) return null;

    const issuedAtIso = payload.issuedAt ?? new Date(payload.ts).toISOString();
    if (!persistedEntry || persistedEntry.token !== token) {
      const nextTokens = {
        ...activeTokensRef.current,
        [cleanSlugKey]: { token, ticketId: payload.ticketId, issuedAt: issuedAtIso },
      };
      activeTokensRef.current = nextTokens;
      setActiveTokens(nextTokens);
    }

    const existing = findIssueBySlug(expectedSlug);
    if (existing) {
      if (existing.dispatchToken !== token) {
        const patched = issuesRef.current.map((iss) =>
          iss.id === existing.id
            ? {
                ...iss,
                dispatchToken: token,
                dispatchLink: buildMagicLink(iss.ticketId, token),
                assignedTo: iss.assignedTo ?? payload.subordinateName,
                assignedToId: iss.assignedToId ?? payload.subordinateEmpId,
                assignedToMobile: iss.assignedToMobile ?? payload.subordinatePhone,
              }
            : iss,
        );
        issuesRef.current = patched;
        setIssues(patched);
      }
      return existing;
    }

    const reconstructed = ensureIssueAi(buildIssueFromTokenPayload(payload));
    const nextIssues = [reconstructed, ...issuesRef.current];
    issuesRef.current = nextIssues;
    setIssues(nextIssues);

    const disp: FieldDispatchRecord = {
      id: `disp_tok_${Date.now()}`,
      ticketId: reconstructed.ticketId,
      issueId: reconstructed.id,
      title: reconstructed.title,
      category: reconstructed.category,
      districtName: reconstructed.districtName ?? payload.district,
      wardNumber: reconstructed.wardNumber ?? extractWardNumber(payload.ward),
      wardName: reconstructed.wardName ?? payload.ward,
      landmark: reconstructed.landmark,
      lat: reconstructed.lat,
      lng: reconstructed.lng,
      deadline: payload.deadline,
      priority: payload.priority,
      subordinateName: payload.subordinateName,
      subordinateEmpId: payload.subordinateEmpId,
      subordinateMobile: payload.subordinatePhone,
      authorityName: payload.authorityName ?? "District Authority",
      authorityEmpId: payload.authorityEmpId,
      instructions: payload.instructions,
      aiWorkers: reconstructed.aiAnalysis?.workforce.totalWorkers,
      aiMaterialsText: reconstructed.aiAnalysis?.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
      aiBudgetInr: reconstructed.aiAnalysis?.estimatedTotalCostInr,
      aiPermanentFix: reconstructed.aiAnalysis?.permanentFixPlan,
      token,
      magicLink: buildMagicLink(reconstructed.ticketId, token),
      dispatchLang: payload.lang,
      dispatchedAt: new Date(payload.ts).toISOString(),
    };
    const nextDisps = [disp, ...dispatchesRef.current.filter((d) => d.issueId !== reconstructed.id)];
    dispatchesRef.current = nextDisps;
    setDispatches(nextDisps);
    return reconstructed;
  }, [findIssueBySlug]);

  const updateReporterIdentity = useCallback((
    oldMobile: string,
    newMobile: string,
    newName: string,
  ) => {
    const cleanOld = oldMobile.replace(/\D/g, "");
    const cleanNew = newMobile.replace(/\D/g, "");
    const cleanName = newName.trim();
    if (!cleanOld && !cleanNew) return;

    const now = new Date().toISOString();
    let changed = false;

    const nextIssues = issuesRef.current.map((iss) => {
      const matchesMobile =
        (cleanOld && (iss.reportedByMobile === cleanOld || iss.reporterPhone === cleanOld)) ||
        (cleanNew && (iss.reportedByMobile === cleanNew || iss.reporterPhone === cleanNew));
      if (!matchesMobile) return iss;

      changed = true;
      const updated: MapPin = {
        ...iss,
        reportedBy:      cleanName || iss.reportedBy,
        reporterName:    cleanName || iss.reporterName,
        reportedByMobile: cleanNew || iss.reportedByMobile,
        reporterPhone:   cleanNew || iss.reporterPhone,
        updatedAt:       now,
      };
      patchIssueToServer(updated);
      return updated;
    });

    if (!changed) return;
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    writeJsonStorage(STORAGE_ISSUES_KEY, nextIssues);
  }, []);

  const clearAllIssues = useCallback(() => {
    issuesRef.current = [];
    setIssues([]);
    writeJsonStorage(STORAGE_ISSUES_KEY, []);
    dispatchesRef.current = [];
    setDispatches([]);
    writeJsonStorage(STORAGE_DISPATCHES_KEY, []);
    activeTokensRef.current = {};
    setActiveTokens({});
    writeJsonStorage(STORAGE_ACTIVE_TOKENS_KEY, {});
    // Clear both the server-side Redis store and the file fallback
    void fetch("/api/issues", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear_all" }),
    }).catch(() => {/* non-fatal */});
  }, []);

  const ensureCitySeedIssues = useCallback((
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _wardId?: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _wardName?: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _districtName?: string,
  ) => {
    // Seed injection disabled — only real user-submitted reports are shown
  }, []);


  return (
    <Ctx.Provider value={{
      isHydrated, issues, fieldStaff, getSubordinateForWard, upsertWardSubordinate,
      enrollFieldStaff, toggleFieldStaffStatus,
      getStaffActiveCount, getStaffRating,
      dispatches, activeTokens, latestDispatch, clearLatestDispatch, updateDispatchDelivery,
      lastSubmittedIssueId, clearLastSubmittedIssue,
      confirmIssue, getUserConfirmedIds, addComment, addIssueComment, submitNewIssue, deleteIssue, refreshAiAnalysis,
      citizenVerify, assignIssue, approveProof, rejectProof,
      acknowledgeIssue, submitProof, reportDelay, registerTokenIssue, findIssueBySlug, ensureCitySeedIssues,
      clearAllIssues, updateReporterIdentity,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useIssues() { return useContext(Ctx); }
