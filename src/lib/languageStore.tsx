"use client";
import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { Language } from "./types";
import {
  translations,
  TranslationDict,
  getCategoryLabel,
  getStatusLabel,
  getSeverityLabel,
  getPriorityLabel,
  getStageLabel,
  getSlaLabel,
  formatRemainingLocalized,
  getTierLabel,
} from "./i18n";
import { IssueCategory, IssuePriority, IssueSeverity, IssueStatus } from "./mockData";

const STORAGE_LANG_KEY = "nagarpulse_language_v1";

interface LanguageCtx {
  lang: Language;
  setLang: (l: Language) => void;
  t: TranslationDict;
  catLabel: (cat: IssueCategory) => string;
  statusLabel: (status: IssueStatus) => string;
  sevLabel: (sev: IssueSeverity) => string;
  prioLabel: (prio: IssuePriority) => string;
  stageLabel: (stageKey: string) => string;
  slaLabel: (status: "on_track" | "at_risk" | "breached") => string;
  formatRemaining: (ms: number) => string;
  tierLabel: (tier: string) => string;
}

const Ctx = createContext<LanguageCtx>({
  lang: "en",
  setLang: () => {},
  t: translations.en,
  catLabel: (c) => getCategoryLabel(c, "en"),
  statusLabel: (s) => getStatusLabel(s, "en"),
  sevLabel: (s) => getSeverityLabel(s, "en"),
  prioLabel: (p) => getPriorityLabel(p, "en"),
  stageLabel: (k) => getStageLabel(k, "en"),
  slaLabel: (s) => getSlaLabel(s, "en"),
  formatRemaining: (ms) => formatRemainingLocalized(ms, "en"),
  tierLabel: (t) => getTierLabel(t, "en"),
});

function isLanguage(val: unknown): val is Language {
  return val === "en" || val === "kn" || val === "hi";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
      if (isLanguage(saved)) {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage errors
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_LANG_KEY && isLanguage(e.newValue)) {
        setLangState(e.newValue);
        document.documentElement.lang = e.newValue;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_LANG_KEY, next);
        document.documentElement.lang = next;
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const t = translations[lang] ?? translations.en;

  const catLabel = useCallback((c: IssueCategory) => getCategoryLabel(c, lang), [lang]);
  const statusLabel = useCallback((s: IssueStatus) => getStatusLabel(s, lang), [lang]);
  const sevLabel = useCallback((s: IssueSeverity) => getSeverityLabel(s, lang), [lang]);
  const prioLabel = useCallback((p: IssuePriority) => getPriorityLabel(p, lang), [lang]);
  const stageLabel = useCallback((k: string) => getStageLabel(k, lang), [lang]);
  const slaLabel = useCallback(
    (s: "on_track" | "at_risk" | "breached") => getSlaLabel(s, lang),
    [lang],
  );
  const formatRemaining = useCallback((ms: number) => formatRemainingLocalized(ms, lang), [lang]);
  const tierLabel = useCallback((tier: string) => getTierLabel(tier, lang), [lang]);

  return (
    <Ctx.Provider
      value={{
        lang,
        setLang,
        t,
        catLabel,
        statusLabel,
        sevLabel,
        prioLabel,
        stageLabel,
        slaLabel,
        formatRemaining,
        tierLabel,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useLanguage() {
  return useContext(Ctx);
}
