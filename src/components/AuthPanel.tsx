"use client";
import { motion, AnimatePresence } from "framer-motion";
import { Role, Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import RoleSwitcher from "./RoleSwitcher";
import CitizenForm from "./forms/CitizenForm";
import SubordinateForm from "./forms/SubordinateForm";
import AuthorityForm from "./forms/AuthorityForm";
import LanguageSwitcher from "./LanguageSwitcher";

interface Props {
  role: Role;
  onRoleChange: (r: Role) => void;
  lang: Language;
  onLangChange: (l: Language) => void;
}

const roleHeadings: Record<Role, { title: string; subtitle: string }> = {
  citizen: {
    title: "Citizen Login",
    subtitle: "Access your civic services dashboard",
  },
  subordinate: {
    title: "Staff Login",
    subtitle: "Pre-authorized municipal personnel access",
  },
  authority: {
    title: "Authority Login",
    subtitle: "Executive governance secure gateway",
  },
};

export default function AuthPanel({ role, onRoleChange, lang, onLangChange }: Props) {
  const t = translations[lang];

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
      <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto">
        <div className="glass-card w-full max-w-md rounded-2xl p-6 sm:p-8">
          {/* Role switcher */}
          <div className="mb-6">
            <RoleSwitcher role={role} onChange={onRoleChange} lang={lang} />
          </div>

          {/* Animated heading */}
          <AnimatePresence mode="wait">
            <motion.div
              key={role + "-heading"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mb-5"
            >
              <h2 className="text-xl font-extrabold text-slate-900">
                {roleHeadings[role].title}
              </h2>
              <p className="text-slate-500 text-sm mt-1">
                {roleHeadings[role].subtitle}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Role form */}
          <AnimatePresence mode="wait">
            <motion.div
              key={role}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.28, ease: "easeInOut" }}
            >
              {role === "citizen" && <CitizenForm lang={lang} />}
              {role === "subordinate" && <SubordinateForm lang={lang} />}
              {role === "authority" && <AuthorityForm lang={lang} />}
            </motion.div>
          </AnimatePresence>
        </div>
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
