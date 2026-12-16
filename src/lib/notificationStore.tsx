"use client";
/**
 * Notification Store — generates live notifications for a citizen whenever
 * their issue changes status (assigned, in-progress, resolved, escalated, reopened).
 *
 * Uses a simple React context. Notifications are keyed by citizenMobile so each
 * citizen only sees their own. The IssueStore wraps this store so every mutation
 * that changes status also fires addNotification().
 */
import React, {
  createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode,
} from "react";
import { IssueStatus } from "./mockData";
import { normalizePhone10 } from "./civicScore";

const STORAGE_NOTIFS_KEY = "nagarpulse_notifications_v1";

export interface CivicNotification {
  id: string;
  ticketId: string;
  issueId: string;
  title: string;
  statusFrom: IssueStatus | null;
  statusTo: IssueStatus;
  kind?: "status" | "impact" | "delay";
  pointsDelta?: number;
  extraTimeLabel?: string;
  officialName?: string;
  officialRole?: "authority" | "subordinate";
  message: string;
  at: string;          // ISO timestamp
  read: boolean;
  citizenMobile: string;
  /** If true, opens the proof/rating modal on click */
  actionRating?: boolean;
}

function statusMessage(to: IssueStatus, ticketId: string, assignedTo?: string): string {
  switch (to) {
    case "assigned":         return `${ticketId} assigned to ward officer${assignedTo ? ` ${assignedTo}` : ""}.`;
    case "work_in_progress": return `${ticketId} — field work has started at the site.`;
    case "proof_uploaded":   return `${ticketId} — Stage 1 complete: final after-photo submitted. Pending Authority Verification.`;
    case "pending_approval": return `${ticketId} — Authority verified & finished! Inspect photos, rate & confirm closure.`;
    case "resolved":         return `${ticketId} closed & resolved after triple sign-off!`;
    case "reopened":         return `${ticketId} returned for rework — needs re-inspection.`;
    default:                 return `${ticketId} status updated to ${to.replace(/_/g, " ")}.`;
  }
}

interface NotifCtx {
  notifications: CivicNotification[];
  addNotification: (n: Omit<CivicNotification, "id" | "read" | "at">) => void;
  markRead: (id: string) => void;
  markAllRead: (mobile: string) => void;
  removeNotificationsForIssue: (issueId: string) => void;
  unreadCount: (mobile: string) => number;
  forCitizen: (mobile: string) => CivicNotification[];
}

const Ctx = createContext<NotifCtx>({
  notifications: [],
  addNotification: () => {},
  markRead: () => {},
  markAllRead: () => {},
  removeNotificationsForIssue: () => {},
  unreadCount: () => 0,
  forCitizen: () => [],
});

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifs, setNotifs] = useState<CivicNotification[]>([]);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_NOTIFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CivicNotification[];
        if (Array.isArray(parsed)) setNotifs(parsed);
      }
    } catch {
      // Ignore storage read errors
    } finally {
      hydratedRef.current = true;
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_NOTIFS_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as CivicNotification[];
        if (Array.isArray(parsed)) setNotifs(parsed);
      } catch {
        // Ignore cross-tab parse errors
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_NOTIFS_KEY, JSON.stringify(notifs.slice(0, 80)));
    } catch {
      // Ignore quota errors
    }
  }, [notifs]);

  const addNotification = useCallback((n: Omit<CivicNotification, "id" | "read" | "at">) => {
    const notif: CivicNotification = {
      ...n,
      id:   `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      read: false,
      at:   new Date().toISOString(),
    };
    setNotifs((prev) => [notif, ...prev]);
  }, []);

  const markRead = useCallback((id: string) => {
    setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  }, []);

  const matchesTarget = (notifMobile: string, queryMobile: string) => {
    if (!queryMobile) return false;
    if (notifMobile === queryMobile) return true;
    const a = normalizePhone10(notifMobile);
    const b = normalizePhone10(queryMobile);
    return a.length === 10 && a === b;
  };

  const markAllRead = useCallback((mobile: string) => {
    setNotifs((prev) => prev.map((n) => (matchesTarget(n.citizenMobile, mobile) ? { ...n, read: true } : n)));
  }, []);

  const removeNotificationsForIssue = useCallback((issueId: string) => {
    setNotifs((prev) => prev.filter((n) => n.issueId !== issueId));
  }, []);

  const unreadCount = useCallback((mobile: string) =>
    notifs.filter((n) => matchesTarget(n.citizenMobile, mobile) && !n.read).length,
  [notifs]);

  const forCitizen = useCallback((mobile: string) =>
    notifs.filter((n) => matchesTarget(n.citizenMobile, mobile)),
  [notifs]);

  return (
    <Ctx.Provider value={{
      notifications: notifs,
      addNotification,
      markRead,
      markAllRead,
      removeNotificationsForIssue,
      unreadCount,
      forCitizen,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useNotifications() { return useContext(Ctx); }
export { statusMessage };
