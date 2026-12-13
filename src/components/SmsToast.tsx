"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X } from "lucide-react";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";

interface Props {
  mobile: string;
  otp: string;
  onDismiss: () => void;
  lang?: Language;
}

export default function SmsToast({ mobile, otp, onDismiss, lang = "en" }: Props) {
  const t = translations[lang];
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => { setVisible(false); onDismiss(); }, 15000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const masked = `+91 ${mobile.slice(0, 5)}-${mobile.slice(5)}`;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, x: 80, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 80, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 340, damping: 28 }}
          className="fixed top-4 right-4 z-[200] w-80 rounded-2xl shadow-2xl overflow-hidden border border-emerald-200"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center gap-2 bg-[#0F172A] px-4 py-2.5">
            <MessageSquare size={14} className="text-emerald-400 flex-shrink-0" />
            <span className="text-xs font-bold text-white/90 flex-1">{t.smsGateway}</span>
            <button
              onClick={() => { setVisible(false); onDismiss(); }}
              className="text-white/40 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <X size={13} />
            </button>
          </div>

          <div className="bg-white px-4 py-3 space-y-2">
            <p className="text-xs text-slate-500 leading-relaxed">
              {t.otpFor} <span className="font-semibold text-slate-700">{masked}</span> {t.otpIs}
            </p>
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
              <span className="text-2xl font-black tracking-[0.3em] text-emerald-700 tabular-nums font-mono">
                {otp}
              </span>
              <span className="text-xs text-emerald-600 font-semibold">{t.validFor}</span>
            </div>
            <p className="text-xs text-slate-400">{t.doNotShare}</p>
          </div>

          <motion.div
            className="h-1 bg-emerald-500"
            initial={{ width: "100%" }}
            animate={{ width: "0%" }}
            transition={{ duration: 15, ease: "linear" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
