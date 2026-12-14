"use client";
import React, { createContext, useContext, useState, ReactNode } from "react";

export interface SessionUser {
  name: string;
  mobile: string;
  wardName: string;
  wardId: string;
  districtName: string;
  districtId: string;
  initials: string;
  role: "citizen" | "subordinate" | "authority";
  empId?: string;              // official badge/employee ID
  designation?: string;        // e.g. Ward Commissioner, Executive Engineer
  department?: string;         // municipal department
  assignedWards?: string[];    // jurisdiction lock ward list
  jurisdictionLocked?: boolean;
  email?: string;              // for authority
  // citizen-specific
  address?: string;
  lat?: number;
  lng?: number;
  trustScore?: number;
}

interface SessionCtx {
  user: SessionUser | null;
  login: (u: SessionUser) => void;
  logout: () => void;
  updateUser: (patch: Partial<SessionUser>) => void;
}

const Ctx = createContext<SessionCtx>({
  user: null,
  login: () => {},
  logout: () => {},
  updateUser: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const login      = (u: SessionUser) => setUser(u);
  const logout     = () => setUser(null);
  const updateUser = (patch: Partial<SessionUser>) =>
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  return (
    <Ctx.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  return useContext(Ctx);
}
