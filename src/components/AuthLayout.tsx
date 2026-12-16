"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Role } from "@/lib/types";
import { useLanguage } from "@/lib/languageStore";
import CivicShowcasePanel from "./CivicShowcasePanel";
import AuthPanel from "./AuthPanel";

export default function AuthLayout() {
  const [role, setRole] = useState<Role>("citizen");
  const { lang, setLang } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left: Civic Showcase Panel (45% desktop, top banner mobile) */}
      <motion.div
        className="lg:w-[45%] lg:min-h-screen lg:sticky lg:top-0 h-56 sm:h-72 lg:h-auto flex-shrink-0"
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <CivicShowcasePanel role={role} lang={lang} onLangChange={setLang} />
      </motion.div>

      {/* Right: Auth Panel (55% desktop, full-width mobile) */}
      <motion.div
        className="flex-1 lg:min-h-screen"
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: "easeOut", delay: 0.1 }}
      >
        <AuthPanel
          role={role}
          onRoleChange={setRole}
          lang={lang}
          onLangChange={setLang}
        />
      </motion.div>
    </div>
  );
}
