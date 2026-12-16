"use client";
import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { normalizePhone10 } from "./civicScore";

export interface SessionUser {
  name: string;
  mobile: string;
  wardName: string;
  wardId: string;
  districtName: string;
  districtId: string;
  initials: string;
  role: "citizen" | "subordinate" | "authority";
  empId?: string;
  designation?: string;
  department?: string;
  assignedWards?: string[];
  jurisdictionLocked?: boolean;
  email?: string;
  address?: string;
  lat?: number;
  lng?: number;
  trustScore?: number;
  verifiedAt?: string;
}

const SESSION_KEY = "nagarpulse_session_v1";

interface SessionCtx {
  user: SessionUser | null;
  isHydrated: boolean;
  login: (u: SessionUser) => void;
  logout: () => void;
  updateUser: (patch: Partial<SessionUser>) => void;
}

const Ctx = createContext<SessionCtx>({
  user: null,
  isHydrated: false,
  login: () => {},
  logout: () => {},
  updateUser: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SessionUser;
        if (parsed && parsed.role && parsed.mobile) {
          setUser(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const login = (u: SessionUser) => {
    const cleanMobile = u.role === "citizen" ? (normalizePhone10(u.mobile) || u.mobile) : u.mobile;
    const normalizedUser: SessionUser = {
      ...u,
      mobile: cleanMobile,
      verifiedAt: u.verifiedAt ?? new Date().toISOString(),
    };
    setUser(normalizedUser);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(normalizedUser));
      } catch {
        // ignore storage errors
      }
    }
  };

  const logout = () => {
    setUser(null);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore storage errors
      }
    }
  };

  const updateUser = (patch: Partial<SessionUser>) =>
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });

  return (
    <Ctx.Provider value={{ user, isHydrated, login, logout, updateUser }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  return useContext(Ctx);
}
