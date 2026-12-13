"use client";
/**
 * IssueStore — single source of truth for all MapPin state.
 * All three role dashboards (Citizen, Subordinate, Authority) read from
 * and write to this context so every status change is immediately visible
 * everywhere without any prop-drilling or manual synchronisation.
 */
import React, {
  createContext, useContext, useState, useCallback, ReactNode,
} from "react";
import {
  MapPin, MOCK_ISSUES, SEVERITY_POINTS,
  IssuePriority, IssueStatus, Subordinate,
} from "./mockData";
import { getEscalatedPriority } from "./slaUtils";

interface IssueCtx {
  issues: MapPin[];

  // Citizen actions
  confirmIssue: (id: string) => void;
  submitNewIssue: (issue: MapPin) => void;
  citizenVerify: (id: string, reopen: boolean, citizenName: string) => void;

  // Authority actions
  assignIssue: (id: string, sub: Subordinate, deadline: string, priority: IssuePriority) => void;
  approveProof: (id: string, authorityName: string) => void;
  rejectProof: (id: string, note: string, authorityName: string) => void;

  // Subordinate actions
  acknowledgeIssue: (id: string, officerName: string, eta?: string) => void;
  submitProof: (id: string, afterImage: string, fieldNotes: string, officerName: string, proofLat?: number, proofLng?: number) => void;
}

const Ctx = createContext<IssueCtx>({
  issues: MOCK_ISSUES,
  confirmIssue: () => {},
  submitNewIssue: () => {},
  citizenVerify: () => {},
  assignIssue: () => {},
  approveProof: () => {},
  rejectProof: () => {},
  acknowledgeIssue: () => {},
  submitProof: () => {},
});

export function IssueProvider({ children }: { children: ReactNode }) {
  const [issues, setIssues] = useState<MapPin[]>(MOCK_ISSUES);

  const update = useCallback((id: string, patch: Partial<MapPin>) => {
    setIssues((prev) => prev.map((i) => i.id === id ? { ...i, ...patch } : i));
  }, []);

  const appendHistory = (
    issue: MapPin,
    by: string,
    role: "citizen" | "subordinate" | "authority",
    action: string,
    note?: string,
  ): MapPin["history"] => [
    ...(issue.history ?? []),
    { at: new Date().toISOString(), by, role, action, note },
  ];

  // ── Citizen ───────────────────────────────────────────────────────────────
  const confirmIssue = useCallback((id: string) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      const count    = iss.confirmations + 1;
      const esc      = getEscalatedPriority(count, iss.priority ?? "normal");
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

  const submitNewIssue = useCallback((issue: MapPin) => {
    setIssues((prev) => [issue, ...prev]);
  }, []);

  const citizenVerify = useCallback((id: string, reopen: boolean, citizenName: string) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: reopen ? "reopened" : "resolved",
        resolvedAt: reopen ? undefined : new Date().toISOString(),
        history: appendHistory(
          iss, citizenName, "citizen",
          reopen ? "Citizen reopened — work incomplete" : "Citizen verified — issue resolved",
        ),
      };
    }));
  }, []);

  // ── Authority ─────────────────────────────────────────────────────────────
  const assignIssue = useCallback((
    id: string, sub: Subordinate, deadline: string, priority: IssuePriority,
  ) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "assigned" as IssueStatus,
        assignedTo: sub.name,
        assignedToId: sub.empId,
        deadline,
        priority,
        assignedAt: new Date().toISOString(),
        history: appendHistory(iss, "Ward Supervisor", "authority",
          `Assigned to ${sub.name} · Priority: ${priority} · Deadline: ${deadline}`),
      };
    }));
  }, []);

  const approveProof = useCallback((id: string, authorityName: string) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "resolved" as IssueStatus,
        resolvedAt: new Date().toISOString(),
        completionDate: new Date().toISOString().slice(0, 10),
        history: appendHistory(iss, authorityName, "authority", "Proof approved — issue resolved"),
      };
    }));
  }, []);

  const rejectProof = useCallback((id: string, note: string, authorityName: string) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "reopened" as IssueStatus,
        rejectionNote: note,
        afterImage: undefined,
        history: appendHistory(iss, authorityName, "authority",
          "Proof rejected — sent back for rework", note),
      };
    }));
  }, []);

  // ── Subordinate ───────────────────────────────────────────────────────────
  const acknowledgeIssue = useCallback((id: string, officerName: string, eta?: string) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      return {
        ...iss,
        status: "work_in_progress" as IssueStatus,
        workStartedAt: new Date().toISOString(),
        history: appendHistory(iss, officerName, "subordinate",
          `Acknowledged & started work${eta ? ` · ETA: ${eta}` : ""}`),
      };
    }));
  }, []);

  const submitProof = useCallback((
    id: string,
    afterImage: string,
    fieldNotes: string,
    officerName: string,
    proofLat?: number,
    proofLng?: number,
  ) => {
    setIssues((prev) => prev.map((iss) => {
      if (iss.id !== id) return iss;
      // Geo-fence check
      let proofGeoVerified: boolean | undefined;
      let proofGeoDistanceM: number | undefined;
      if (proofLat !== undefined && proofLng !== undefined) {
        const R = 6_371_000;
        const φ1 = (iss.lat * Math.PI) / 180;
        const φ2 = (proofLat * Math.PI) / 180;
        const Δφ = ((proofLat - iss.lat) * Math.PI) / 180;
        const Δλ = ((proofLng - iss.lng) * Math.PI) / 180;
        const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
        const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        proofGeoDistanceM = Math.round(d);
        proofGeoVerified = d <= 300;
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
        history: appendHistory(iss, officerName, "subordinate",
          "Resolution proof submitted — pending authority review"),
      };
    }));
  }, []);

  return (
    <Ctx.Provider value={{
      issues,
      confirmIssue, submitNewIssue, citizenVerify,
      assignIssue, approveProof, rejectProof,
      acknowledgeIssue, submitProof,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useIssues() { return useContext(Ctx); }
