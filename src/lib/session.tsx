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
  empId?: string;   // for subordinate
  email?: string;   // for authority
}

interface SessionCtx {
  user: SessionUser | null;
  login: (u: SessionUser) => void;
  logout: () => void;
}

const Ctx = createContext<SessionCtx>({
  user: null,
  login: () => {},
  logout: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const login = (u: SessionUser) => setUser(u);
  const logout = () => setUser(null);
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export function useSession() {
  return useContext(Ctx);
}
