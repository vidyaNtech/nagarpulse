"use client";
import { motion } from "framer-motion";
import { Role, Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { Users, Shield } from "lucide-react";

interface Props {
  role: Role;
  onChange: (r: Role) => void;
  lang: Language;
}

const roles: { key: Extract<Role, "citizen" | "authority">; icon: React.ReactNode }[] = [
  { key: "citizen", icon: <Users size={14} /> },
  { key: "authority", icon: <Shield size={14} /> },
];

export default function RoleSwitcher({ role, onChange, lang }: Props) {
  const t = translations[lang];
  const labels: Record<Extract<Role, "citizen" | "authority">, string> = {
    citizen: t.citizen,
    authority: t.authority,
  };
  const activeIdx = Math.max(0, roles.findIndex((r) => r.key === role));

  return (
    <div className="relative flex bg-slate-100 rounded-xl p-1 gap-1" role="tablist" aria-label="Role selection">
      {/* Sliding background indicator */}
      <motion.div
        className="absolute top-1 bottom-1 rounded-lg bg-white shadow-sm border border-slate-200/80"
        style={{ width: `calc(${100 / roles.length}% - 4px)` }}
        animate={{ x: `calc(${activeIdx * 100}% + ${activeIdx * 4}px)` }}
        transition={{ type: "spring", stiffness: 400, damping: 35 }}
      />
      {roles.map((r) => (
        <button
          key={r.key}
          role="tab"
          aria-selected={role === r.key}
          onClick={() => onChange(r.key)}
          className={`relative z-10 flex items-center justify-center gap-1.5 flex-1 py-2.5 px-2 rounded-lg text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            role === r.key ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <span className={role === r.key ? (r.key === "authority" ? "text-amber-600" : "text-emerald-600") : ""}>
            {r.icon}
          </span>
          <span>{labels[r.key]}</span>
        </button>
      ))}
    </div>
  );
}
