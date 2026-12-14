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
  createContext, useContext, useState, useCallback, ReactNode,
} from "react";
import { IssueStatus } from "./mockData";

export interface CivicNotification {
  id: string;
  ticketId: string;
  issueId: string;
  title: string;
  statusFrom: IssueStatus | null;
  statusTo: IssueStatus;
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
  unreadCount: (mobile: string) => number;
  forCitizen: (mobile: string) => CivicNotification[];
}

const Ctx = createContext<NotifCtx>({
  notifications: [],
  addNotification: () => {},
  markRead: () => {},
  markAllRead: () => {},
  unreadCount: () => 0,
  forCitizen: () => [],
});

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifs, setNotifs] = useState<CivicNotification[]>([]);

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

  const markAllRead = useCallback((mobile: string) => {
    setNotifs((prev) => prev.map((n) => n.citizenMobile === mobile ? { ...n, read: true } : n));
  }, []);

  const unreadCount = useCallback((mobile: string) =>
    notifs.filter((n) => n.citizenMobile === mobile && !n.read).length,
  [notifs]);

  const forCitizen = useCallback((mobile: string) =>
    notifs.filter((n) => n.citizenMobile === mobile),
  [notifs]);

  return (
    <Ctx.Provider value={{ notifications: notifs, addNotification, markRead, markAllRead, unreadCount, forCitizen }}>
      {children}
    </Ctx.Provider>
  );
}

export function useNotifications() { return useContext(Ctx); }
export { statusMessage };
