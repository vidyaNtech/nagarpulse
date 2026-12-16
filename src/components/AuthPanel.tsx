"use client";
import { motion, AnimatePresence } from "framer-motion";
import { Role, Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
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

export default function AuthPanel({ role, onRoleChange, lang, onLangChange }: Props) {
  const activeRole: "citizen" | "authority" = role === "authority" ? "authority" : "citizen";
  const t = translations[lang];
  const roleHeadings: Record<"citizen" | "authority", { title: string; subtitle: string }> = {
    citizen: {
      title: t.citizenLoginTitle,
      subtitle: t.citizenLoginSub,
    },
    authority: {
      title: t.authorityLoginTitle,
      subtitle: t.authorityLoginSub,
    },
  };

  return (
    <div className="min-h-full flex flex-col justify-between bg-[#F8FAFC]">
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
      <div className="flex-1 flex flex-col items-center justify-center px-3 sm:px-4 py-5 sm:py-6 overflow-y-auto overflow-x-hidden max-w-full">
        <div className="glass-card w-full max-w-md rounded-2xl p-4 sm:p-8 overflow-hidden box-border">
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
      </div>

      {/* Footer */}
      <div className="px-6 pb-4 text-center">
        <p className="text-xs text-slate-400">
          {t.platformFooter}
        </p>
      </div>
    </div>
  );
}
