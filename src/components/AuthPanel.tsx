"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Role, Language } from "@/lib/types";
import { useIssues } from "@/lib/issueStore";
import { maskMobile } from "@/lib/officialRoster";
import { Smartphone, ExternalLink, MessageSquare } from "lucide-react";
import RoleSwitcher from "./RoleSwitcher";
import CitizenForm from "./forms/CitizenForm";
import AuthorityForm from "./forms/AuthorityForm";
import LanguageSwitcher from "./LanguageSwitcher";

interface Props {
  role: Role;
  onRoleChange: (r: Role) => void;
  lang: Language;
  onLangChange: (l: Language) => void;
}

const roleHeadings: Record<"citizen" | "authority", { title: string; subtitle: string }> = {
  citizen: {
    title: "Citizen Login",
    subtitle: "Access your civic services dashboard",
  },
  authority: {
    title: "Authority Login",
    subtitle: "Executive governance secure gateway",
  },
};

export default function AuthPanel({ role, onRoleChange, lang, onLangChange }: Props) {
  const activeRole: "citizen" | "authority" = role === "authority" ? "authority" : "citizen";
  const { dispatches } = useIssues();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const previewDispatch = dispatches[selectedIdx] ?? dispatches[0];

  return (
    <div className="h-full flex flex-col bg-[#F8FAFC]">
      {/* Top utility bar */}
      <div className="flex items-center justify-between px-6 pt-5 pb-2">
        {/* Mobile brand */}
        <div className="lg:hidden">
          <span className="text-lg font-extrabold text-slate-900">
            Nagar<span className="text-emerald-600">Pulse</span>
          </span>
        </div>
        <div className="ml-auto">
          <LanguageSwitcher current={lang} onChange={onLangChange} />
        </div>
      </div>

      {/* Auth card */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 overflow-y-auto gap-4">
        <div className="glass-card w-full max-w-md rounded-2xl p-6 sm:p-8">
          {/* 2-Portal Role Switcher (Citizen & Authority) */}
          <div className="mb-6">
            <RoleSwitcher role={activeRole} onChange={onRoleChange} lang={lang} />
          </div>

          {/* Animated heading */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRole + "-heading"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mb-5"
            >
              <h2 className="text-xl font-extrabold text-slate-900">
                {roleHeadings[activeRole].title}
              </h2>
              <p className="text-slate-500 text-sm mt-1">
                {roleHeadings[activeRole].subtitle}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Role form */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRole}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.28, ease: "easeInOut" }}
            >
              {activeRole === "citizen" ? (
                <CitizenForm lang={lang} />
              ) : (
                <AuthorityForm lang={lang} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Evaluator Quick-Access: Field Task Link (Demo Preview) — No Subordinate Login Needed */}
        {previewDispatch && (
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-blue-50/80 p-4 shadow-sm space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                  <Smartphone size={14} />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-blue-950">
                    Field Task Link (Demo Preview)
                  </p>
                  <p className="text-[11px] text-blue-700">
                    Field staff receive a 1-tap SMS magic link upon Authority dispatch — no separate login needed.
                  </p>
                </div>
              </div>
            </div>

            {dispatches.length > 1 && (
              <select
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                aria-label="Select dispatched field task"
                className="w-full bg-white border border-blue-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {dispatches.map((d, idx) => (
                  <option key={d.id} value={idx}>
                    {d.ticketId} · {d.subordinateName} ({maskMobile(d.subordinateMobile)}) — {d.title}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center justify-between gap-2 bg-white border border-blue-200/80 rounded-xl px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="font-mono font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare size={11} className="text-emerald-600 flex-shrink-0" />
                  {previewDispatch.ticketId} · {previewDispatch.subordinateName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  SMS → +91 {maskMobile(previewDispatch.subordinateMobile)} · {previewDispatch.wardName}
                </p>
              </div>
              <Link
                href={previewDispatch.magicLink}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors whitespace-nowrap flex-shrink-0"
              >
                Open Task <ExternalLink size={12} />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 pb-4 text-center">
        <p className="text-xs text-slate-400">
          © 2024 NagarPulse · Smart Municipal Governance Platform
        </p>
      </div>
    </div>
  );
}
