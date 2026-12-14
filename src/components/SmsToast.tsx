"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  X,
  ExternalLink,
  MapPin,
  Calendar,
  Smartphone,
  Send,
  CheckCircle2,
} from "lucide-react";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { FieldDispatchRecord, buildDispatchMessage } from "@/lib/issueStore";
import { CATEGORY_CONFIG } from "@/lib/categoryConfig";
import { maskMobile } from "@/lib/officialRoster";
import { WORK_ORDER_LANGS, WorkOrderLang } from "@/lib/workOrderI18n";

interface Props {
  mobile?: string;
  otp?: string;
  dispatch?: FieldDispatchRecord | null;
  onDismiss: () => void;
  lang?: Language;
}

export default function SmsToast({ mobile = "", otp, dispatch, onDismiss, lang = "en" }: Props) {
  const t = translations[lang];
  const [visible, setVisible] = useState(true);
  const [woLang, setWoLang] = useState<WorkOrderLang>(dispatch?.dispatchLang ?? "en");
  const durationSec = dispatch ? 28 : 15;

  useEffect(() => {
    if (dispatch?.dispatchLang) {
      setWoLang(dispatch.dispatchLang);
    }
  }, [dispatch?.dispatchLang]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onDismiss();
    }, durationSec * 1000);
    return () => clearTimeout(timer);
  }, [onDismiss, durationSec]);

  const targetMobile = dispatch ? maskMobile(dispatch.subordinateMobile) : mobile;
  const masked = targetMobile.includes("X")
    ? `+91 ${targetMobile}`
    : `+91 ${targetMobile.slice(0, 5)}-${targetMobile.slice(5)}`;

  const digits10 = dispatch
    ? dispatch.subordinateMobile.replace(/\D/g, "").slice(-10)
    : "";
  const fullMagicUrl =
    dispatch && typeof window !== "undefined"
      ? `${window.location.origin}${dispatch.magicLink}`
      : dispatch?.magicLink ?? "";
  const dispatchMessage = dispatch
    ? buildDispatchMessage(dispatch, fullMagicUrl, woLang)
    : "";
  const whatsappUrl = dispatch
    ? `https://wa.me/91${digits10}?text=${encodeURIComponent(dispatchMessage)}`
    : "#";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, x: 80, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 80, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 340, damping: 28 }}
          className="fixed top-4 right-4 z-[950] w-80 sm:w-[400px] rounded-2xl shadow-2xl overflow-hidden border border-emerald-200 bg-white"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center gap-2 bg-[#0F172A] px-4 py-2.5">
            <MessageSquare size={14} className="text-emerald-400 flex-shrink-0" />
            <span className="text-xs font-bold text-white/95 flex-1">
              {dispatch ? "Field Task Dispatch Confirmation" : t.smsGateway}
            </span>
            {dispatch && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  dispatch.smsSimulated === false
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                }`}
              >
                {dispatch.smsSimulated === false ? "✓ SMS Sent" : "Simulated SMS"}
              </span>
            )}
            <button
              onClick={() => {
                setVisible(false);
                onDismiss();
              }}
              className="text-white/40 hover:text-white transition-colors"
              aria-label="Dismiss"
            >
              <X size={13} />
            </button>
          </div>

          {dispatch ? (
            <div className="bg-white px-4 py-3 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 flex items-center gap-1">
                  <Smartphone size={12} className="text-emerald-600" />
                  To: <strong className="text-slate-900">{dispatch.subordinateName}</strong> ({dispatch.subordinateEmpId})
                </span>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  {masked}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-black text-slate-900">{dispatch.ticketId}</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                    style={{
                      color: CATEGORY_CONFIG[dispatch.category].color,
                      background: CATEGORY_CONFIG[dispatch.category].bg,
                    }}
                  >
                    {CATEGORY_CONFIG[dispatch.category].label}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-800 leading-snug">{dispatch.title}</p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin size={10} /> {dispatch.districtName} · Ward #{dispatch.wardNumber} ({dispatch.wardName})
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={10} /> SLA: {dispatch.deadline}
                  </span>
                </div>
                {(dispatch.aiWorkers || dispatch.aiBudgetInr) && (
                  <p className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-1 mt-1">
                    AI Work Order: {dispatch.aiWorkers ?? 2} workers · Daily Est. ₹{(dispatch.aiBudgetInr ?? 0).toLocaleString("en-IN")}
                  </p>
                )}
                {dispatch.instructions && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 mt-1">
                    Note: {dispatch.instructions}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-medium">
                <CheckCircle2 size={12} className="flex-shrink-0" />
                <span>
                  {dispatch.smsSimulated === false
                    ? `Real SMS delivered via TextBee to ${masked}`
                    : `Simulated SMS ready (add TEXTBEE_API_KEY for live carrier SMS)`}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Translate WhatsApp Work Order:
                </span>
                <div className="flex gap-1">
                  {WORK_ORDER_LANGS.map((l) => (
                    <button
                      key={l.key}
                      type="button"
                      onClick={() => setWoLang(l.key)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                        woLang === l.key
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Send size={12} /> Send via WhatsApp
                </a>
                <Link
                  href={dispatch.magicLink}
                  onClick={() => {
                    setVisible(false);
                    onDismiss();
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  Preview Field Task <ExternalLink size={12} />
                </Link>
              </div>
            </div>
          ) : (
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
          )}

          <motion.div
            className="h-1 bg-emerald-500"
            initial={{ width: "100%" }}
            animate={{ width: "0%" }}
            transition={{ duration: durationSec, ease: "linear" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
