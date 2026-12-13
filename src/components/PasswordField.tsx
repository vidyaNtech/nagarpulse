"use client";
import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { motion } from "framer-motion";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";

interface Props {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  showStrength?: boolean;
  placeholder?: string;
  lang: Language;
  id?: string;
}

function getStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length >= 12) score++;
  const clamp = Math.min(score, 4);
  const data = [
    { label: "weak", color: "#ef4444" },
    { label: "weak", color: "#ef4444" },
    { label: "fair", color: "#f59e0b" },
    { label: "good", color: "#3b82f6" },
    { label: "strong", color: "#059669" },
  ];
  return { score: clamp, ...data[clamp] };
}

export default function PasswordField({ value, onChange, label, showStrength, placeholder, lang, id }: Props) {
  const [show, setShow] = useState(false);
  const t = translations[lang];
  const strength = getStrength(value);
  const strengthLabel = t[strength.label as keyof typeof t] as string;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
          {label}
        </label>
      )}
      <div className="relative">
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
          <Lock size={16} />
        </div>
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || t.password}
          autoComplete="current-password"
          className="w-full pl-10 pr-11 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all"
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      {/* Strength bars */}
      {showStrength && value.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-1"
        >
          <div className="flex gap-1 h-1">
            {[1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                className="flex-1 rounded-full"
                animate={{
                  backgroundColor: i <= strength.score ? strength.color : "#e2e8f0",
                }}
                transition={{ duration: 0.3 }}
              />
            ))}
          </div>
          <div className="flex justify-between items-center">
            <span className="text-xs text-slate-500">{t.passwordStrength}</span>
            <span className="text-xs font-semibold" style={{ color: strength.color }}>
              {strengthLabel}
            </span>
          </div>
        </motion.div>
      )}
    </div>
  );
}
