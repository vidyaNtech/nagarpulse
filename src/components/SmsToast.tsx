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
  Copy,
  Check,
  FileDown,
} from "lucide-react";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useLanguage } from "@/lib/languageStore";
import { FieldDispatchRecord, buildDispatchMessage, useIssues } from "@/lib/issueStore";
import { CATEGORY_CONFIG } from "@/lib/categoryConfig";
import { maskMobile } from "@/lib/officialRoster";
import { WORK_ORDER_LANGS, WorkOrderLang, getWorkOrderCopy } from "@/lib/workOrderI18n";
import { buildWhatsAppSendUrl, copyTextToClipboard } from "@/lib/whatsappDispatch";
import { downloadWorkOrderPdf } from "@/lib/workOrderPdf";

interface Props {
  mobile?: string;
  otp?: string;
  dispatch?: FieldDispatchRecord | null;
  onDismiss: () => void;
  lang?: Language;
}

export default function SmsToast({ mobile = "", otp, dispatch, onDismiss, lang: langProp }: Props) {
  const { lang: ctxLang, catLabel } = useLanguage();
  const { issues } = useIssues();
  const activeLang = langProp ?? ctxLang;
  const t = translations[activeLang];
  const woCopy = getWorkOrderCopy(activeLang);
  const [visible, setVisible] = useState(true);
  const [woLang, setWoLang] = useState<WorkOrderLang>(dispatch?.dispatchLang ?? activeLang);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const durationSec = dispatch ? 35 : 15;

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

  const fullMagicUrl =
    dispatch && typeof window !== "undefined"
      ? `${window.location.origin}${dispatch.magicLink}`
      : dispatch?.magicLink ?? "";
  const matchedIssue = dispatch ? issues.find((i) => i.id === dispatch.issueId) : undefined;
  const dispatchMessage = dispatch
    ? buildDispatchMessage(
        { ...dispatch, aiAnalysis: matchedIssue?.aiAnalysis },
        fullMagicUrl,
        woLang,
      )
    : "";
  const whatsappUrl = dispatch
    ? buildWhatsAppSendUrl(dispatch.subordinateMobile, dispatchMessage)
    : "#";

  const handleCopyMessage = async () => {
    if (!dispatchMessage) return;
    const ok = await copyTextToClipboard(dispatchMessage);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadPdf = async () => {
    if (!dispatch) return;
    setDownloadingPdf(true);
    try {
      await downloadWorkOrderPdf({
        ticketId: dispatch.ticketId,
        title: dispatch.title,
        description: matchedIssue?.description,
        category: dispatch.category,
        priority: dispatch.priority,
        districtName: dispatch.districtName,
        wardNumber: dispatch.wardNumber,
        wardName: dispatch.wardName,
        landmark: dispatch.landmark,
        lat: dispatch.lat,
        lng: dispatch.lng,
        deadline: dispatch.deadline,
        beforeImage: matchedIssue?.beforeImage,
        subordinateName: dispatch.subordinateName,
        subordinateEmpId: dispatch.subordinateEmpId,
        subordinateMobile: dispatch.subordinateMobile,
        authorityName: dispatch.authorityName,
        authorityEmpId: dispatch.authorityEmpId,
        instructions: dispatch.instructions,
        magicLink: dispatch.magicLink,
        aiAnalysis: matchedIssue?.aiAnalysis,
        lang: woLang,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, x: 80, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 80, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 340, damping: 28 }}
          className="fixed top-4 right-3 left-3 sm:left-auto sm:right-4 z-[950] w-auto sm:w-[420px] max-w-[420px] rounded-2xl shadow-2xl overflow-hidden border border-emerald-200 bg-white"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center gap-2 bg-[#0F172A] px-4 py-2.5">
            <MessageSquare size={14} className="text-emerald-400 flex-shrink-0" />
            <span className="text-xs font-bold text-white/95 flex-1">
              {dispatch ? t.fieldDispatchConfirmation : t.smsGateway}
            </span>
            {dispatch && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  dispatch.smsSimulated === false
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                }`}
              >
                {dispatch.smsSimulated === false ? t.smsSentBadge : t.simulatedSmsBadge}
              </span>
            )}
            <button
              onClick={() => {
                setVisible(false);
                onDismiss();
              }}
              className="text-white/40 hover:text-white transition-colors"
              aria-label={t.dismiss}
            >
              <X size={13} />
            </button>
          </div>

          {dispatch ? (
            <div className="bg-white px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 flex items-center gap-1">
                  <Smartphone size={12} className="text-emerald-600" />
                  <strong className="text-slate-900">{dispatch.subordinateName}</strong> ({dispatch.subordinateEmpId})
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
                    {catLabel(dispatch.category)}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-800 leading-snug">{dispatch.title}</p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin size={10} /> {dispatch.districtName} · #{dispatch.wardNumber} ({dispatch.wardName})
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={10} /> SLA: {dispatch.deadline}
                  </span>
                </div>
                {(dispatch.aiWorkers || dispatch.aiBudgetInr) && (
                  <p className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-1 mt-1">
                    {woCopy.aiSummaryTitle}: {dispatch.aiWorkers ?? 2} {t.aiWorkersUnit} · ₹{(dispatch.aiBudgetInr ?? 0).toLocaleString("en-IN")}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-medium">
                <CheckCircle2 size={12} className="flex-shrink-0" />
                <span>
                  {dispatch.smsSimulated === false
                    ? `${t.realSmsDelivered} ${masked}`
                    : t.simulatedSmsReady}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t.translateWhatsAppWorkOrder}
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

              {/* Primary Work-Order PDF + WhatsApp + Copy + Preview actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <FileDown size={13} /> 📄 {t.downloadWorkOrderPdf}
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Send size={12} /> {t.sendViaWhatsApp}
                </a>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors border border-slate-200"
                >
                  {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  {copied ? t.copiedFeedback : "Copy Field Link & Message"}
                </button>
                <Link
                  href={dispatch.magicLink}
                  onClick={() => {
                    setVisible(false);
                    onDismiss();
                  }}
                  className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  {t.previewFieldTask} <ExternalLink size={12} />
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
