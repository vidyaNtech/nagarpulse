"use client";
import React, {
  createContext, useContext, useState, useCallback, useRef, useEffect, ReactNode,
} from "react";
import {
  MapPin, MOCK_ISSUES, SUBORDINATES,
  IssueCategory, IssuePriority, IssueStatus, Subordinate,
} from "./mockData";
import { KARNATAKA_DISTRICTS } from "./karnatakaData";
import { getEscalatedPriority } from "./slaUtils";
import { useNotifications, statusMessage } from "./notificationStore";
import { normalizeNewIssue } from "./issueUtils";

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
  landmark: string;
  wardName: string;
  deadline: string;
  priority: IssuePriority;
  subordinateName: string;
  subordinateEmpId: string;
  subordinateMobile: string;
  authorityName: string;
  authorityEmpId?: string;
  instructions?: string;
  token: string;
  magicLink: string;
  dispatchedAt: string;
  smsSimulated?: boolean;
  dispatchMessage?: string;
}

export function buildDispatchMessage(
  record: Pick<FieldDispatchRecord, "ticketId" | "category" | "landmark" | "wardName" | "deadline" | "instructions">,
  fullLink: string,
): string {
  const lines = [
    `NagarPulse Field Task Dispatch`,
    `Ticket: ${record.ticketId}`,
    `Category: ${record.category.toUpperCase()}`,
    `Location: ${record.landmark} (${record.wardName})`,
    `SLA Deadline: ${record.deadline}`,
  ];
  if (record.instructions) {
    lines.push(`Instructions: ${record.instructions}`);
  }
  lines.push(`Open Field Task: ${fullLink}`);
  return lines.join("\n");
}

const STORAGE_ISSUES_KEY = "nagarpulse_issues_v2";
const STORAGE_DISPATCHES_KEY = "nagarpulse_dispatches_v1";
const STORAGE_STAFF_KEY = "nagarpulse_field_staff_v1";
const STORAGE_USER_CONFIRMS_KEY = "nagarpulse_user_confirms_v1";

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
  return `/field-task/${encodeURIComponent(ticketSlug(ticketId))}?token=${encodeURIComponent(token)}`;
}

function makeDispatchToken(): string {
  return `np_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const SEED_TOKENS: Record<string, string> = {
  "1": "np_demo_w24_8841",
  "2": "np_demo_w24_8792",
};

const SEEDED_MOCK_ISSUES: MapPin[] = MOCK_ISSUES.map((iss) => {
  const token = SEED_TOKENS[iss.id];
  if (!token) return iss;
  const sub = SUBORDINATES.find((s) => s.empId === iss.assignedToId);
  return {
    ...iss,
    assignedToMobile: sub?.mobile ?? "9880112244",
    assignedBy: "Ananya Rao",
    assignedById: "MCC-AUTH-024",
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
  landmark: iss.landmark,
  wardName: iss.wardName ?? "Ward 24 • Kuvempunagar",
  deadline: iss.deadline ?? "2024-07-06",
  priority: iss.priority ?? "normal",
  subordinateName: iss.assignedTo ?? "Vikram S.",
  subordinateEmpId: iss.assignedToId ?? "MUN-JE-1042",
  subordinateMobile: iss.assignedToMobile ?? "9880112244",
  authorityName: iss.assignedBy ?? "Ananya Rao",
  authorityEmpId: iss.assignedById ?? "MCC-AUTH-024",
  instructions: iss.dispatchNotes,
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
  issues: MapPin[];
  fieldStaff: Subordinate[];
  enrollFieldStaff: (
    input: EnrollFieldStaffInput,
  ) => { ok: true; member: Subordinate } | { ok: false; error: string };
  toggleFieldStaffStatus: (id: string) => void;
  getStaffActiveCount: (empId: string) => number;
  getStaffRating: (staff: Subordinate) => number;
  dispatches: FieldDispatchRecord[];
  latestDispatch: FieldDispatchRecord | null;
  clearLatestDispatch: () => void;
  updateDispatchDelivery: (dispatchId: string, simulated: boolean, message: string) => void;
  lastSubmittedIssueId: string | null;
  clearLastSubmittedIssue: () => void;
  confirmIssue: (id: string, userKey?: string) => void;
  getUserConfirmedIds: (userKey?: string) => string[];
  addIssueComment: (id: string, authorName: string, text: string) => void;
  submitNewIssue: (issue: MapPin) => MapPin;
  citizenVerify: (id: string, reopen: boolean, citizenName: string, rating?: number, feedback?: string) => void;
  assignIssue: (
    id: string,
    sub: Subordinate,
    deadline: string,
    priority: IssuePriority,
    authority?: string | OfficerStamp,
    instructions?: string,
  ) => FieldDispatchRecord | null;
  approveProof: (id: string, authority: string | OfficerStamp) => void;
  rejectProof: (id: string, note: string, authority: string | OfficerStamp) => void;
  acknowledgeIssue: (id: string, officer: string | OfficerStamp, eta?: string) => void;
  submitProof: (id: string, afterImage: string, fieldNotes: string, officer: string | OfficerStamp, proofLat?: number, proofLng?: number) => void;
  findIssueBySlug: (slug: string) => MapPin | undefined;
  ensureCitySeedIssues: (districtId: string, wardId?: string, wardName?: string, districtName?: string) => void;
}

const Ctx = createContext<IssueCtx>({
  issues: SEEDED_MOCK_ISSUES,
  fieldStaff: SUBORDINATES,
  enrollFieldStaff: () => ({ ok: false, error: "Not initialized" }),
  toggleFieldStaffStatus: () => {},
  getStaffActiveCount: () => 0,
  getStaffRating: (s) => s.rating,
  dispatches: SEEDED_DISPATCHES,
  latestDispatch: null,
  clearLatestDispatch: () => {},
  updateDispatchDelivery: () => {},
  lastSubmittedIssueId: null,
  clearLastSubmittedIssue: () => {},
  confirmIssue: () => {},
  getUserConfirmedIds: () => [],
  addIssueComment: () => {},
  submitNewIssue: (issue) => issue,
  citizenVerify: () => {},
  assignIssue: () => null,
  approveProof: () => {},
  rejectProof: () => {},
  acknowledgeIssue: () => {},
  submitProof: () => {},
  findIssueBySlug: () => undefined,
  ensureCitySeedIssues: () => {},
});

export function IssueProvider({ children }: { children: ReactNode }) {
  const [issues, setIssues] = useState<MapPin[]>(SEEDED_MOCK_ISSUES);
  const [fieldStaff, setFieldStaff] = useState<Subordinate[]>(SUBORDINATES);
  const [dispatches, setDispatches] = useState<FieldDispatchRecord[]>(SEEDED_DISPATCHES);
  const [userConfirms, setUserConfirms] = useState<Record<string, string[]>>({});
  const [latestDispatch, setLatestDispatch] = useState<FieldDispatchRecord | null>(null);
  const [lastSubmittedIssueId, setLastSubmittedIssueId] = useState<string | null>(null);

  const issuesRef = useRef<MapPin[]>(issues);
  issuesRef.current = issues;
  const fieldStaffRef = useRef<Subordinate[]>(fieldStaff);
  fieldStaffRef.current = fieldStaff;
  const dispatchesRef = useRef<FieldDispatchRecord[]>(dispatches);
  dispatchesRef.current = dispatches;
  const userConfirmsRef = useRef<Record<string, string[]>>(userConfirms);
  userConfirmsRef.current = userConfirms;
  const hydratedRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { addNotification } = useNotifications();

  // Hydrate shared state from localStorage so magic links opened in new tabs work seamlessly
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedIssues = window.localStorage.getItem(STORAGE_ISSUES_KEY);
      if (savedIssues) {
        const parsed = JSON.parse(savedIssues) as MapPin[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const parsedIds = new Set(parsed.map((i) => i.id));
          const missingSeeds = SEEDED_MOCK_ISSUES.filter((s) => !parsedIds.has(s.id));
          const merged = [...parsed, ...missingSeeds];
          issuesRef.current = merged;
          setIssues(merged);
        }
      }
      const savedStaff = window.localStorage.getItem(STORAGE_STAFF_KEY);
      if (savedStaff) {
        const parsedS = JSON.parse(savedStaff) as Subordinate[];
        if (Array.isArray(parsedS) && parsedS.length > 0) {
          fieldStaffRef.current = parsedS;
          setFieldStaff(parsedS);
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
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_ISSUES_KEY, JSON.stringify(issues));
      window.localStorage.setItem(STORAGE_STAFF_KEY, JSON.stringify(fieldStaff));
      window.localStorage.setItem(STORAGE_DISPATCHES_KEY, JSON.stringify(dispatches));
      window.localStorage.setItem(STORAGE_USER_CONFIRMS_KEY, JSON.stringify(userConfirms));
    } catch {
      // Ignore quota errors
    }
  }, [issues, fieldStaff, dispatches, userConfirms]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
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
        message:       statusMessage(statusTo, issue.ticketId, assignedTo),
        citizenMobile,
        actionRating:  statusTo === "resolved" || statusTo === "proof_uploaded",
      });
    }
    if (statusTo === "proof_uploaded") {
      addNotification({
        ticketId:      issue.ticketId,
        issueId:       issue.id,
        title:         issue.title,
        statusFrom:    issue.status,
        statusTo,
        message:       `${issue.ticketId} — Field proof submitted by ${assignedTo ?? issue.assignedTo ?? "officer"} for review.`,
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
    }

    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      const count = iss.confirmations + 1;
      const esc   = getEscalatedPriority(count, iss.priority ?? "normal");
      const histNote = esc ? `Community-escalated to ${esc} (${count} confirmations)` : undefined;
      return {
        ...iss,
        confirmations: count,
        priority: esc ?? iss.priority,
        history: [
          ...(iss.history ?? []),
          ...(histNote ? [{ at: new Date().toISOString(), by: "System", role: "authority" as const, action: histNote }] : []),
        ],
      };
    }));
  }, []);

  const getUserConfirmedIds = useCallback((userKey?: string) => {
    if (!userKey) return [];
    return userConfirms[userKey] ?? [];
  }, [userConfirms]);

  const addIssueComment = useCallback((id: string, authorName: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const nowIso = new Date().toISOString();
    const comment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      at: nowIso,
      by: authorName.trim() || "Citizen",
      text: clean,
    };
    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        comments: [...(iss.comments ?? []), comment],
        history: appendHistory(iss, comment.by, "citizen", `Added community comment`, clean),
      };
    });
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
  }, []);

  const submitNewIssue = useCallback((issue: MapPin): MapPin => {
    const normalized = normalizeNewIssue(issue, issuesRef.current);
    const nextIssues = [normalized, ...issuesRef.current];
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
    setLastSubmittedIssueId(normalized.id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setLastSubmittedIssueId((curr) => (curr === normalized.id ? null : curr));
    }, 12000);
    return normalized;
  }, []);

  const citizenVerify = useCallback((
    id: string, reopen: boolean, citizenName: string,
    rating?: number, feedback?: string,
  ) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      const newStatus: IssueStatus = reopen ? "reopened" : "resolved";
      return {
        ...iss,
        status: newStatus,
        resolvedAt: reopen ? undefined : new Date().toISOString(),
        citizenRating: rating,
        citizenFeedback: feedback,
        history: appendHistory(
          iss, citizenName, "citizen",
          reopen
            ? `Citizen reopened — work incomplete${feedback ? `: ${feedback}` : ""}`
            : `Citizen verified resolved (${rating ? `${rating}/5 stars` : "no rating"})`,
        ),
      };
    }));
  }, []);

  const assignIssue = useCallback((
    id: string,
    sub: Subordinate,
    deadline: string,
    priority: IssuePriority,
    authority: string | OfficerStamp = "Ward Supervisor",
    instructions?: string,
  ): FieldDispatchRecord | null => {
    const target = issuesRef.current.find((i) => i.id === id);
    if (!target) return null;

    const stamp = normalizeStamp(authority);
    const token = makeDispatchToken();
    const magicLink = buildMagicLink(target.ticketId, token);
    const nowIso = new Date().toISOString();

    const record: FieldDispatchRecord = {
      id: `disp_${Date.now()}`,
      ticketId: target.ticketId,
      issueId: target.id,
      title: target.title,
      category: target.category,
      landmark: target.landmark,
      wardName: target.wardName ?? sub.wardName,
      deadline,
      priority,
      subordinateName: sub.name,
      subordinateEmpId: sub.empId,
      subordinateMobile: sub.mobile,
      authorityName: stamp.name,
      authorityEmpId: stamp.empId,
      instructions: instructions?.trim() || undefined,
      token,
      magicLink,
      dispatchedAt: nowIso,
    };

    const nextIssues = issuesRef.current.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "assigned" as IssueStatus,
        assignedTo: sub.name,
        assignedToId: sub.empId,
        assignedToMobile: sub.mobile,
        assignedBy: stamp.name,
        assignedById: stamp.empId,
        dispatchToken: token,
        dispatchLink: magicLink,
        dispatchNotes: instructions?.trim() || iss.dispatchNotes,
        dispatchedAt: nowIso,
        deadline,
        priority,
        assignedAt: nowIso,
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

    const nextDispatches = [record, ...dispatchesRef.current.filter((d) => d.issueId !== id)];
    dispatchesRef.current = nextDispatches;
    setDispatches(nextDispatches);
    setLatestDispatch(record);

    notify(target, "assigned", sub.name);
    return record;
  }, [notify]);

  const approveProof = useCallback((id: string, authority: string | OfficerStamp) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(authority);
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "resolved" as IssueStatus,
        resolvedAt: new Date().toISOString(),
        resolvedBy: stamp.name,
        resolvedById: stamp.empId,
        completionDate: new Date().toISOString().slice(0, 10),
        history: appendHistory(
          iss,
          stamp,
          "authority",
          `Proof approved — marked Resolved by ${formatStampLabel(stamp)}`,
        ),
      };
    }));
    if (target) notify(target, "resolved");
  }, [notify]);

  const rejectProof = useCallback((id: string, note: string, authority: string | OfficerStamp) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(authority);
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "reopened" as IssueStatus,
        rejectionNote: note,
        afterImage: undefined,
        history: appendHistory(iss, stamp, "authority",
          `Proof rejected by ${formatStampLabel(stamp)} — sent back for rework`, note),
      };
    }));
    if (target) notify(target, "reopened");
  }, [notify]);

  const acknowledgeIssue = useCallback((id: string, officer: string | OfficerStamp, eta?: string) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(officer);
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "work_in_progress" as IssueStatus,
        workStartedAt: new Date().toISOString(),
        history: appendHistory(iss, stamp, "subordinate",
          `Acknowledged via mobile field link by ${formatStampLabel(stamp)}${eta ? ` · ETA: ${eta}` : ""}`),
      };
    }));
    if (target) notify(target, "work_in_progress");
  }, [notify]);

  const submitProof = useCallback((
    id: string, afterImage: string, fieldNotes: string, officer: string | OfficerStamp,
    proofLat?: number, proofLng?: number,
  ) => {
    const target = issuesRef.current.find((i) => i.id === id);
    const stamp = normalizeStamp(officer);
    setIssues((prev) => prev.map((iss) => {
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
      return {
        ...iss,
        status: "proof_uploaded" as IssueStatus,
        afterImage,
        fieldNotes,
        proofSubmittedAt: new Date().toISOString(),
        proofLat,
        proofLng,
        proofGeoVerified,
        proofGeoDistanceM,
        history: appendHistory(iss, stamp, "subordinate",
          `Resolution proof submitted via mobile magic link by ${formatStampLabel(stamp)} — pending authority review`),
      };
    }));
    if (target) notify(target, "proof_uploaded", stamp.name);
  }, [notify]);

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
    return { ok: true as const, member };
  }, []);

  const toggleFieldStaffStatus = useCallback((id: string) => {
    const nextStaff = fieldStaffRef.current.map((s) =>
      s.id === id ? { ...s, isActive: !s.isActive } : s,
    );
    fieldStaffRef.current = nextStaff;
    setFieldStaff(nextStaff);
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

  const ensureCitySeedIssues = useCallback((
    districtId: string,
    wardId?: string,
    wardName?: string,
    districtName?: string,
  ) => {
    if (!districtId) return;
    if (issuesRef.current.some((i) => i.districtId === districtId)) return;

    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    if (!dist) return;
    const ward = dist.wards.find((w) => w.id === wardId || w.name === wardName) ?? dist.wards[0];
    if (!ward) return;

    const now = Date.now();
    const seeded: MapPin[] = [
      {
        id: `seed-${dist.id}-1`,
        ticketId: `#NGR-${dist.id.slice(0, 3).toUpperCase()}-101`,
        category: "pothole",
        categoryIcon: "AlertTriangle",
        title: `Road Surface Repair Needed in ${ward.name.split("•")[1]?.trim() || ward.name}`,
        rootCause: "Heavy Rain Erosion",
        landmark: `Main Junction, ${ward.name}`,
        severity: "high",
        priority: "urgent",
        status: "work_in_progress",
        confirmations: 8,
        reportedBy: "Citizen Reporter",
        reportedByMobile: "9000000001",
        reporterId: "seed_comm_1",
        reporterPhone: "9000000001",
        reportedAt: new Date(now - 36 * 3_600_000).toISOString(),
        description: `Road surface damage reported by residents near ${ward.name}.`,
        x: 360,
        y: 280,
        lat: Number((ward.lat + 0.0011).toFixed(5)),
        lng: Number((ward.lng + 0.0009).toFixed(5)),
        districtId: dist.id,
        districtName: districtName ?? dist.name,
        wardName: ward.name,
        ward: ward.name,
        beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
        isMine: false,
      },
      {
        id: `seed-${dist.id}-2`,
        ticketId: `#NGR-${dist.id.slice(0, 3).toUpperCase()}-102`,
        category: "streetlight",
        categoryIcon: "Zap",
        title: `Streetlight Outage Near ${ward.name}`,
        rootCause: "Cable Fault",
        landmark: `Market Road, ${ward.name}`,
        severity: "medium",
        priority: "normal",
        status: "submitted",
        confirmations: 4,
        reportedBy: "Local Resident",
        reportedByMobile: "9000000002",
        reporterId: "seed_comm_2",
        reporterPhone: "9000000002",
        reportedAt: new Date(now - 12 * 3_600_000).toISOString(),
        description: `LED pole offline along the main pedestrian stretch.`,
        x: 440,
        y: 230,
        lat: Number((ward.lat - 0.0009).toFixed(5)),
        lng: Number((ward.lng - 0.0012).toFixed(5)),
        districtId: dist.id,
        districtName: districtName ?? dist.name,
        wardName: ward.name,
        ward: ward.name,
        beforeImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
        isMine: false,
      },
    ];

    const nextIssues = [...issuesRef.current, ...seeded];
    issuesRef.current = nextIssues;
    setIssues(nextIssues);
  }, []);

  return (
    <Ctx.Provider value={{
      issues, fieldStaff, enrollFieldStaff, toggleFieldStaffStatus,
      getStaffActiveCount, getStaffRating,
      dispatches, latestDispatch, clearLatestDispatch, updateDispatchDelivery,
      lastSubmittedIssueId, clearLastSubmittedIssue,
      confirmIssue, getUserConfirmedIds, addIssueComment, submitNewIssue, citizenVerify,
      assignIssue, approveProof, rejectProof,
      acknowledgeIssue, submitProof, findIssueBySlug, ensureCitySeedIssues,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useIssues() { return useContext(Ctx); }
