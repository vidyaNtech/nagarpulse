"use client";
import { Language } from "@/lib/types";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  current?: Language;
  onChange?: (lang: Language) => void;
  dark?: boolean;
}

const langs: { code: Language; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिंदी" },
];

export default function LanguageSwitcher({ current, onChange, dark }: Props) {
  const { lang: ctxLang, setLang: ctxSetLang } = useLanguage();
  const activeLang = current ?? ctxLang;
  const handleChange = (l: Language) => {
    if (onChange) onChange(l);
    else ctxSetLang(l);
  };

  return (
    <div
      className={`flex items-center rounded-full p-0.5 gap-0.5 flex-shrink-0 ${
        dark
          ? "bg-white/10 border border-white/20"
          : "bg-slate-100 border border-slate-200"
      }`}
      role="group"
      aria-label="Language switcher"
    >
      {langs.map((lang) => (
        <button
          key={lang.code}
          type="button"
          onClick={() => handleChange(lang.code)}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
            activeLang === lang.code
              ? dark
                ? "bg-white text-slate-900 shadow-sm"
                : "bg-white text-slate-900 shadow-sm"
              : dark
              ? "text-slate-300 hover:text-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
          aria-pressed={activeLang === lang.code}
          style={{ fontFamily: "'Plus Jakarta Sans', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif" }}
        >
          {lang.label}
        </button>
      ))}
    </div>
  );
}
