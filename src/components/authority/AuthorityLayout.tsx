"use client";
import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useSession } from "@/lib/session";
import { useIssues, OfficerStamp, buildDispatchMessage } from "@/lib/issueStore";
import { useNotifications } from "@/lib/notificationStore";
import { maskMobile } from "@/lib/officialRoster";
import { sendSmsViaApi } from "@/lib/smsClient";
import SmsToast from "@/components/SmsToast";
import { useRouter } from "next/navigation";
import { MapPin as MapPinType, CATEGORY_TO_DEPARTMENTS, IssuePriority, Subordinate } from "@/lib/mockData";
import FieldStaffPanel from "./FieldStaffPanel";
import { CATEGORY_CONFIG, STATUS_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { getSlaInfo, formatRemaining } from "@/lib/slaUtils";
import SlaCountdown from "@/components/SlaCountdown";
import GeoVerifyBadge from "@/components/GeoVerifyBadge";
import TimeDemoBar from "@/components/TimeDemoBar";
import { MapFilters } from "@/components/dashboard/MapFilterBar";
import {
  LogOut, Map as MapIcon, LayoutList, AlertTriangle, Clock, CheckCircle2,
  Users, X, Loader2, RefreshCw, ThumbsUp, ChevronLeft, ChevronRight,
  Shield, ArrowLeft, TrendingUp, TrendingDown, Flame, Zap, Smartphone, ExternalLink, Bell,
  Sparkles, Send, ShieldAlert, Languages, BarChart3, FileDown, Copy, Check, Star,
} from "lucide-react";
import { analyzeCivicIssueWithAI, extractWardNumber } from "@/lib/aiAnalyzer";
import { WORK_ORDER_LANGS, WorkOrderLang } from "@/lib/workOrderI18n";
import { useLanguage } from "@/lib/languageStore";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { buildWhatsAppSendUrl, copyTextToClipboard, sanitizeWhatsAppPhone91 } from "@/lib/whatsappDispatch";
import { buildWorkOrderPdfInputFromIssue, downloadAuthorityAuditPdf, downloadWorkOrderPdf } from "@/lib/workOrderPdf";
import AiAnalysisCard from "@/components/AiAnalysisCard";
import DelayReportModal from "@/components/DelayReportModal";
import WardHotspotIntelligence from "./WardHotspotIntelligence";
import Governance3DAnalytics from "./Governance3DAnalytics";
import EditProfileModal from "@/components/EditProfileModal";

const LeafletMap = dynamic(() => import("@/components/dashboard/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-slate-100">
      <p className="text-sm text-slate-400 animate-pulse">Loading map…</p>
    </div>
  ),
});

// ── Before/After drag-scrub slider ────────────────────────────────────────────
function BASlider({ before, after }: { before: string; after: string }) {
  const [pos, setPos] = useState(50);
  const containerRef  = useRef<HTMLDivElement>(null);
  const dragging      = useRef(false);

  const update = (x: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos(Math.min(100, Math.max(0, ((x - rect.left) / rect.width) * 100)));
  };

  return (
    <div ref={containerRef}
      className="relative w-full h-52 select-none overflow-hidden rounded-2xl border border-slate-200 cursor-col-resize shadow-sm"
      onMouseDown={() => { dragging.current = true; }}
      onMouseMove={(e) => { if (dragging.current) update(e.clientX); }}
      onMouseUp={() => { dragging.current = false; }}
      onMouseLeave={() => { dragging.current = false; }}
      onTouchMove={(e) => update(e.touches[0].clientX)}
      onTouchEnd={() => { dragging.current = false; }}>
      {/* After — full base */}
      <div className="absolute inset-0">
        <img src={after} alt="After" className="w-full h-full object-cover" />
        <span className="absolute top-3 right-3 bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow">AFTER ✓</span>
      </div>
      {/* Before — clipped left */}
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={before} alt="Before" className="w-full h-full object-cover" />
        <span className="absolute top-3 left-3 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow">BEFORE</span>
      </div>
      {/* Scrub handle */}
      <div className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-lg" style={{ left: `${pos}%` }}>
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white shadow-2xl border-2 border-slate-200 flex items-center justify-center">
          <ChevronLeft size={10} className="text-slate-500 -mr-0.5" />
          <ChevronRight size={10} className="text-slate-500 -ml-0.5" />
        </div>
      </div>
      <p className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/55 text-white text-xs px-3 py-1 rounded-full pointer-events-none font-medium">
        ← drag to compare →
      </p>
    </div>
  );
}

// ── Verify & Auto-Assign to Ward Subordinate Drawer ───────────────────────────
function AssignDrawer({
  issue,
  onClose,
  authorityStamp,
  authorityWardName,
  onOpenStaffManager,
}: {
  issue: MapPinType;
  onClose: () => void;
  authorityStamp: OfficerStamp;
  authorityWardName: string;
  onOpenStaffManager: () => void;
}) {
  const {
    fieldStaff,
    assignIssue,
    getSubordinateForWard,
    getStaffActiveCount,
    getStaffRating,
    updateDispatchDelivery,
    refreshAiAnalysis,
  } = useIssues();
  const { lang, t, catLabel, sevLabel, prioLabel } = useLanguage();

  const issueWard = issue.wardName ?? issue.ward ?? authorityWardName;
  const issueDistrict = issue.districtName ?? "Mysuru";
  const wardNo = issue.wardNumber ?? extractWardNumber(issueWard);
  const autoMatchedSub = getSubordinateForWard(issue.districtId, issue.wardId, issueWard);
  const districtRoster = fieldStaff.filter(
    (s) => (!issue.districtId || s.districtId === issue.districtId) && s.isActive,
  );
  const availableOfficers = districtRoster.length > 0 ? districtRoster : fieldStaff;
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(
    autoMatchedSub?.id ?? availableOfficers[0]?.id ?? "",
  );
  const designatedSub =
    availableOfficers.find((s) => s.id === selectedOfficerId) ?? autoMatchedSub;

  const liveAi =
    issue.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: issue.beforeImage,
      title: issue.title,
      description: issue.description,
      category: issue.category,
      severity: issue.severity,
      rootCause: issue.rootCause,
      districtName: issueDistrict,
      wardName: issueWard,
      landmark: issue.landmark,
      lat: issue.lat,
      lng: issue.lng,
      confirmations: issue.confirmations,
      claimedExpenseInr: issue.claimedExpenseInr,
    });

  const [priority, setPriority] = useState<IssuePriority>(issue.priority ?? "normal");
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [instructions, setInstructions] = useState(
    issue.dispatchNotes ?? liveAi.permanentFixPlan,
  );
  const [woLang, setWoLang] = useState<WorkOrderLang>(lang);
  const [launchWhatsApp, setLaunchWhatsApp] = useState(true);
  const [autoDownloadPdf, setAutoDownloadPdf] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const catCfg = CATEGORY_CONFIG[issue.category];
  const sevCfg = SEVERITY_CONFIG[issue.severity];

  const previewSlug = issue.ticketId.replace(/^#/, "").trim();
  const previewMagicLink = issue.dispatchLink ?? `/field-task/${encodeURIComponent(previewSlug)}`;
  const previewOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const previewDispatchMsg = buildDispatchMessage(
    {
      ticketId: issue.ticketId,
      title: issue.title,
      category: issue.category,
      districtName: issueDistrict,
      wardNumber: wardNo,
      wardName: issueWard,
      landmark: issue.landmark,
      lat: issue.lat,
      lng: issue.lng,
      deadline,
      priority,
      instructions,
      aiWorkers: liveAi.workforce.totalWorkers,
      aiMaterialsText: liveAi.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
      aiBudgetInr: liveAi.estimatedTotalCostInr,
      aiPermanentFix: liveAi.permanentFixPlan,
      dispatchLang: woLang,
    },
    `${previewOrigin}${previewMagicLink}`,
    woLang,
  );

  const handleDownloadPdfPreview = async (magicLinkOverride?: string) => {
    setDownloadingPdf(true);
    try {
      await downloadWorkOrderPdf({
        ticketId: issue.ticketId,
        title: issue.title,
        description: issue.description,
        category: issue.category,
        priority,
        districtName: issueDistrict,
        wardNumber: wardNo,
        wardName: issueWard,
        landmark: issue.landmark,
        lat: issue.lat,
        lng: issue.lng,
        deadline,
        beforeImage: issue.beforeImage,
        subordinateName: designatedSub?.name ?? issue.assignedTo ?? "Ward Subordinate",
        subordinateEmpId: designatedSub?.empId ?? issue.assignedToId,
        subordinateMobile: designatedSub?.mobile ?? issue.assignedToMobile,
        authorityName: authorityStamp.name,
        authorityEmpId: authorityStamp.empId,
        instructions,
        magicLink: magicLinkOverride ?? previewMagicLink,
        aiAnalysis: liveAi,
        lang: woLang,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCopyFallback = async () => {
    const ok = await copyTextToClipboard(previewDispatchMsg);
    if (ok) {
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    }
  };

  const handleAssign = async () => {
    if (!designatedSub) return;
    setSaving(true);
    const record = assignIssue(
      issue.id,
      designatedSub,
      deadline,
      priority,
      authorityStamp,
      instructions,
      woLang,
    );
    if (record) {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const fullLink = `${origin}${record.magicLink}`;
      const dispatchMessage = buildDispatchMessage(record, fullLink, woLang);
      const waUrl = buildWhatsAppSendUrl(designatedSub.mobile, dispatchMessage);

      // Open WhatsApp unsaved-number Click-to-Chat synchronously inside click handler
      if (launchWhatsApp && typeof window !== "undefined") {
        window.open(waUrl, "_blank", "noopener,noreferrer");
      }

      if (autoDownloadPdf) {
        void handleDownloadPdfPreview(record.magicLink);
      }

      const smsRes = await sendSmsViaApi(designatedSub.mobile, dispatchMessage);
      updateDispatchDelivery(record.id, smsRes.simulated, dispatchMessage);
    }
    setSaving(false);
    onClose();
  };

  const PRIORITY_OPTS: { key: IssuePriority; label: string; color: string; bg: string; icon: React.ReactNode }[] = [
    { key: "normal",       label: prioLabel("normal"),       color: "#64748b", bg: "#f1f5f9", icon: null },
    { key: "urgent",       label: prioLabel("urgent"),       color: "#d97706", bg: "#fef3c7", icon: <TrendingUp size={12} /> },
    { key: "critical_sla", label: prioLabel("critical_sla"), color: "#dc2626", bg: "#fee2e2", icon: <Flame size={12} /> },
  ];

  return (
    <motion.div className="fixed inset-0 z-[700] flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-full max-w-lg bg-white shadow-2xl flex flex-col z-10"
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-amber-700 to-amber-800 text-white flex-shrink-0">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base">{t.verifyAutoDispatchTitle}</p>
            <p className="text-xs text-amber-200 mt-0.5 font-mono">
              {issue.ticketId} · {issueDistrict} · #{wardNo}
            </p>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Issue summary card */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2">
            <div className="flex gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ color: catCfg.color, background: catCfg.bg }}>{catLabel(issue.category)}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>{sevLabel(issue.severity)}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-900 text-white">
                Ward #{wardNo}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 leading-snug">{issue.title}</p>
            <p className="text-xs text-slate-500">📍 {issue.landmark} · {issueWard}</p>
          </div>

          {/* Translate Work Order Language Switcher */}
          <div className="flex items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-950">
                <Languages size={14} className="text-indigo-600" />
                {woLang === "kn" ? "ಕಾರ್ಯ ಆದೇಶ ಅನುವಾದ:" : woLang === "hi" ? "कार्य आदेश अनुवाद:" : "Translate Work Order:"}
              </span>
            <div className="flex gap-1">
              {WORK_ORDER_LANGS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => setWoLang(l.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    woLang === l.key
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* NagaraPulse AI Analysis */}
          <AiAnalysisCard
            analysis={liveAi}
            onRefresh={() => refreshAiAnalysis(issue.id)}
            lang={woLang}
            category={issue.category}
          />

          {/* Auto-Matched 1-to-1 Ward Subordinate + Persisted Officer Dropdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {t.designatedSubordinateLabel} (#{wardNo})
              </label>
              <button
                type="button"
                onClick={() => { onClose(); onOpenStaffManager(); }}
                className="text-xs font-bold text-amber-700 hover:text-amber-900 underline"
              >
                {t.editWardOfficer}
              </button>
            </div>

            {availableOfficers.length > 0 && (
              <select
                value={designatedSub?.id ?? ""}
                onChange={(e) => setSelectedOfficerId(e.target.value)}
                aria-label="Select Ward Officer"
                className="w-full px-3 py-2.5 min-h-[44px] bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {availableOfficers.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name} ({off.empId}) · {off.wardName} · +91 {off.mobile}
                  </option>
                ))}
              </select>
            )}

            {designatedSub ? (
              <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/50 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-extrabold flex-shrink-0">
                    {designatedSub.avatar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">
                      {designatedSub.name}{" "}
                      <span className="font-mono text-xs font-bold text-slate-600">({designatedSub.empId})</span>
                    </p>
                    <p className="text-xs text-slate-600 truncate">{designatedSub.designation}</p>
                    <p className="text-xs font-mono font-bold text-emerald-700 mt-0.5">
                      📱 +91 {designatedSub.mobile} ({maskMobile(designatedSub.mobile)})
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 text-xs">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold text-[10px]">
                    1-to-1 Match
                  </span>
                  <p className="font-bold text-slate-700 mt-1">
                    {getStaffActiveCount(designatedSub.empId)} active · ★ {getStaffRating(designatedSub).toFixed(1)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center space-y-2">
                <p className="text-xs font-semibold text-amber-900">
                  No subordinate mapped to {issueWard}.
                </p>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenStaffManager(); }}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Assign Ward Officer
                </button>
              </div>
            )}
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t.priorityLevelLabel}</label>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITY_OPTS.map((opt) => (
                <button key={opt.key} type="button" onClick={() => setPriority(opt.key)}
                  className="flex flex-col items-center gap-1 py-2.5 rounded-xl border-2 transition-all"
                  style={priority === opt.key
                    ? { borderColor: opt.color, background: opt.bg, color: opt.color }
                    : { borderColor: "#e2e8f0", background: "white", color: "#64748b" }}>
                  {opt.icon}
                  <span className="text-xs font-bold">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Deadline */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{t.targetSlaDeadline}</label>
            <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm focus:outline-none focus:border-amber-400 transition-colors" />
          </div>

          {/* Instructions */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {t.permanentFixInstructionsLabel}
            </label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={2}
              className="w-full px-3.5 py-2 bg-white border-2 border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:border-amber-400 resize-none transition-colors"
            />
          </div>

          {/* Work-Order PDF + WhatsApp Unsaved Number + Copy Fallback */}
          <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPdfPreview()}
                disabled={downloadingPdf}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold transition-colors shadow-sm"
              >
                <FileDown size={13} /> 📄 {t.downloadWorkOrderPdf}
              </button>
              <button
                type="button"
                onClick={handleCopyFallback}
                className="flex items-center justify-center gap-1.5 py-2.5 min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
              >
                {copiedMsg ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copiedMsg ? t.copiedFeedback : "Copy Field Link & Message"}
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={launchWhatsApp}
                onChange={(e) => setLaunchWhatsApp(e.target.checked)}
                className="rounded accent-emerald-600"
              />
              <Send size={12} className="text-emerald-600 flex-shrink-0" />
              <span>
                {t.openWhatsAppDispatchCheck} ({sanitizeWhatsAppPhone91(designatedSub?.mobile) ?? "91..."})
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDownloadPdf}
                onChange={(e) => setAutoDownloadPdf(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <FileDown size={12} className="text-indigo-600 flex-shrink-0" />
              <span>📄 {t.downloadWorkOrderPdf} (WorkOrder_{previewSlug}.pdf)</span>
            </label>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 flex gap-3 flex-shrink-0">
          <button onClick={onClose} className="px-4 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
            {t.cancel}
          </button>
          <button onClick={handleAssign} disabled={!designatedSub || saving}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm">
            {saving
              ? <><Loader2 size={15} className="animate-spin" /> {t.dispatchingWait}</>
              : (
                <>
                  <Zap size={15} />{" "}
                  {lang === "kn"
                    ? "ವಾರ್ಡ್ ಅಧಿಕಾರಿಗೆ ನಿಯೋಜಿಸಿ"
                    : lang === "hi"
                    ? "वार्ड अधिकारी को सौंपें"
                    : "Assign to Ward Officer"}
                </>
              )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Stage 2 Proof Review Modal ────────────────────────────────────────────────
function ProofReview({ issue, onClose, authorityStamp }: {
  issue: MapPinType; onClose: () => void; authorityStamp: OfficerStamp;
}) {
  const { approveProof, rejectProof, refreshAiAnalysis, issues } = useIssues();
  const { lang, t, catLabel, sevLabel } = useLanguage();
  const [rejectNote, setRejectNote] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [acting, setActing]         = useState(false);

  const liveIssue = issues.find((i) => i.id === issue.id) ?? issue;
  const catCfg  = CATEGORY_CONFIG[liveIssue.category];
  const sevCfg  = SEVERITY_CONFIG[liveIssue.severity];
  const liveAi  =
    liveIssue.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: liveIssue.beforeImage,
      title: liveIssue.title,
      description: liveIssue.description,
      category: liveIssue.category,
      severity: liveIssue.severity,
      rootCause: liveIssue.rootCause,
      districtName: liveIssue.districtName ?? "Mysuru",
      wardName: liveIssue.wardName ?? "Ward 24 • Kuvempunagar",
      landmark: liveIssue.landmark,
      lat: liveIssue.lat,
      lng: liveIssue.lng,
      confirmations: liveIssue.confirmations,
      claimedExpenseInr: liveIssue.claimedExpenseInr,
    });

  const handleApprove = async () => {
    setActing(true);
    await new Promise(r => setTimeout(r, 700));
    approveProof(issue.id, authorityStamp);
    setActing(false);
    onClose();
  };

  const handleReject = async () => {
    if (!rejectNote.trim()) return;
    setActing(true);
    await new Promise(r => setTimeout(r, 700));
    rejectProof(issue.id, rejectNote, authorityStamp);
    setActing(false);
    onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 z-[700] flex items-end sm:items-center justify-center p-0 sm:p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="relative bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[94vh] overflow-y-auto z-10"
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: catCfg.color, background: catCfg.bg }}>{catLabel(liveIssue.category)}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>{sevLabel(liveIssue.severity)}</span>
            </div>
            <h3 className="font-bold text-slate-900 text-base leading-snug">{issue.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">{issue.ticketId}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors flex-shrink-0 ml-3">
            <X size={14} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Before/After */}
          {issue.afterImage ? (
            <BASlider before={issue.beforeImage} after={issue.afterImage} />
          ) : (
            <div className="relative rounded-2xl overflow-hidden h-44 border border-slate-200">
              <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                <span className="text-white text-xs font-semibold bg-red-600/90 px-2.5 py-1 rounded-full">
                  Before — After photo not yet uploaded
                </span>
              </div>
            </div>
          )}

          {/* Geo-fence verification */}
          {issue.proofGeoVerified !== undefined && issue.proofGeoDistanceM !== undefined && (
            <GeoVerifyBadge verified={issue.proofGeoVerified} distanceM={issue.proofGeoDistanceM} />
          )}

          {/* Field notes & attached expense receipts */}
          {liveIssue.fieldNotes && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 space-y-2">
              <p className="text-xs font-bold text-blue-800 uppercase tracking-wide">{t.officerFieldNotes}</p>
              <p className="text-sm text-blue-700 leading-relaxed">{liveIssue.fieldNotes}</p>
              {liveIssue.claimedExpenseInr && (
                <p className="text-xs font-mono font-bold text-blue-900">
                  {lang === "kn" ? "ಕ್ಲೈಮ್ ಮಾಡಿದ ವೆಚ್ಚ:" : lang === "hi" ? "दावा किया गया खर्च:" : "Cost Spent:"} ₹{liveIssue.claimedExpenseInr.toLocaleString("en-IN")}
                  {liveIssue.expenseBillNote ? ` (${liveIssue.expenseBillNote})` : ""}
                </p>
              )}
              {liveIssue.expenseReceipts && liveIssue.expenseReceipts.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[11px] font-bold text-blue-900 uppercase tracking-wide">
                    Receipts / Expense Bills ({liveIssue.expenseReceipts.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {liveIssue.expenseReceipts.map((rec, idx) => (
                      <a
                        key={`${rec.name}_${idx}`}
                        href={rec.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative w-16 h-16 rounded-lg overflow-hidden border border-blue-300 bg-white block"
                        title={rec.name}
                      >
                        <img src={rec.dataUrl} alt={rec.name} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Authority Verification & Expense Audit PDF Download */}
          <button
            type="button"
            onClick={() => void downloadAuthorityAuditPdf(liveIssue, lang)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <FileDown size={14} />{" "}
            {lang === "kn"
              ? "ಪರಿಶೀಲನೆ ಮತ್ತು ವೆಚ್ಚ ಆಡಿಟ್ PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ"
              : lang === "hi"
              ? "सत्यापन और खर्च ऑडिट PDF डाउनलोड करें"
              : "Download Verification & Expense Audit PDF"}
          </button>

          {/* NagaraPulse AI Analysis + Fund Misuse Detection */}
          <AiAnalysisCard analysis={liveAi} onRefresh={() => refreshAiAnalysis(liveIssue.id)} />

          {/* Officer card */}
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
              {issue.assignedTo?.[0] ?? "JE"}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">{issue.assignedTo ?? "—"}</p>
              <p className="text-xs text-slate-500 font-mono">
                {issue.assignedToId}
                {issue.proofSubmittedAt && (
                  <> · Submitted {new Date(issue.proofSubmittedAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</>
                )}
              </p>
            </div>
          </div>

          {/* Decision — Stage 2 moves to Pending Citizen Confirmation (never closes directly) */}
          {!showReject ? (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button onClick={handleApprove} disabled={acting}
                className="flex flex-col items-center gap-1.5 py-3.5 px-2 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors shadow-sm">
                {acting ? <Loader2 size={20} className="animate-spin" /> : <ThumbsUp size={20} />}
                <div className="text-center">
                  <p className="text-sm font-bold leading-tight">{t.authorityVerifyFinish}</p>
                  <p className="text-[11px] text-emerald-100 mt-0.5">{t.notifyCitizenFinalClose}</p>
                </div>
              </button>
              <button onClick={() => setShowReject(true)}
                className="flex flex-col items-center gap-1.5 py-3.5 px-2 bg-white border-2 border-red-300 text-red-700 rounded-xl font-semibold hover:bg-red-50 transition-colors">
                <RefreshCw size={20} />
                <div className="text-center">
                  <p className="text-sm font-bold leading-tight">{t.rejectSendBack}</p>
                  <p className="text-[11px] text-red-400 mt-0.5">{t.reopenForRework}</p>
                </div>
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                {t.rejectionReason} <span className="text-red-500">*</span>
              </label>
              <textarea value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={4}
                placeholder={t.descriptionPlaceholder}
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:border-red-400 resize-none transition-colors" />
              <div className="flex gap-2">
                <button onClick={() => setShowReject(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
                  ← {t.back}
                </button>
                <button onClick={handleReject} disabled={acting || !rejectNote.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 disabled:opacity-40 transition-colors">
                  {acting ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  {t.rejectSendBack}
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Priority accent color ─────────────────────────────────────────────────────
function priorityAccent(issue: MapPinType): string {
  if (issue.priority === "critical_sla" || issue.severity === "critical") return "border-l-4 border-l-red-500";
  if (issue.priority === "urgent"       || issue.severity === "high")     return "border-l-4 border-l-amber-500";
  return "border-l-4 border-l-slate-200";
}

// ── Issue Row ─────────────────────────────────────────────────────────────────
function IssueRow({ issue, onAssign, onReview, onDelay, onFocus, simOffset = 0, inJurisdiction = true }: {
  issue: MapPinType;
  onAssign: (i: MapPinType) => void;
  onReview: (i: MapPinType) => void;
  onDelay:  (i: MapPinType) => void;
  onFocus:  (i: MapPinType) => void;
  simOffset?: number;
  inJurisdiction?: boolean;
}) {
  const [showAudit, setShowAudit] = useState(false);
  const [copiedRow, setCopiedRow] = useState(false);
  const { fieldStaff, getSubordinateForWard } = useIssues();
  const { lang, t, catLabel, sevLabel, statusLabel } = useLanguage();
  const catCfg  = CATEGORY_CONFIG[issue.category];
  const sevCfg  = SEVERITY_CONFIG[issue.severity];
  const statCfg = STATUS_CONFIG[issue.status];
  const needsAssign = issue.status === "submitted";
  const needsReview = issue.status === "proof_uploaded";
  const awaitingCitizen = issue.status === "pending_approval";
  const isReopened  = issue.status === "reopened";
  const canReassign = issue.status === "assigned" || issue.status === "work_in_progress";
  const slaInfo = getSlaInfo(issue, simOffset);
  const isLowSlaTime = Boolean(slaInfo?.isLowTime);
  const historyList = issue.history ?? [];
  const wardNo = issue.wardNumber ?? extractWardNumber(issue.wardName ?? issue.ward);
  const ai = issue.aiAnalysis;
  const auditFlag = ai?.fundMisuseAudit?.status === "flagged";

  // Always resolve the latest edited Ward Officer from persisted localStorage roster when available
  const livePersistedOfficer =
    (issue.assignedToId && fieldStaff.find((s) => s.empId === issue.assignedToId)) ||
    getSubordinateForWard(issue.districtId, issue.wardId, issue.wardName ?? issue.ward);
  const displayOfficerName = livePersistedOfficer?.name ?? issue.assignedTo;
  const displayOfficerId = livePersistedOfficer?.empId ?? issue.assignedToId;
  const displayOfficerPhone = livePersistedOfficer?.mobile ?? issue.assignedToMobile;

  const fullDispatchLink = issue.dispatchLink
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${issue.dispatchLink}`
    : "";
  const dispatchMsgText = issue.dispatchLink
    ? buildDispatchMessage(
        {
          ticketId: issue.ticketId,
          title: issue.title,
          category: issue.category,
          districtName: issue.districtName ?? "Mysuru",
          wardNumber: wardNo,
          wardName: issue.wardName ?? "Ward 24 • Kuvempunagar",
          landmark: issue.landmark,
          lat: issue.lat,
          lng: issue.lng,
          deadline: issue.deadline ?? "",
          priority: issue.priority ?? "normal",
          instructions: issue.dispatchNotes,
          aiWorkers: issue.aiAnalysis?.workforce.totalWorkers,
          aiMaterialsText: issue.aiAnalysis?.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
          aiBudgetInr: issue.aiAnalysis?.estimatedTotalCostInr,
          aiPermanentFix: issue.aiAnalysis?.permanentFixPlan,
          aiAnalysis: issue.aiAnalysis,
        },
        fullDispatchLink,
        lang,
      )
    : "";

  return (
    <div className={`bg-white rounded-xl overflow-hidden border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all ${priorityAccent(issue)}`}>
      {/* Reopened feedback banner */}
      {isReopened && issue.rejectionNote && (
        <div className="bg-orange-50 border-b border-orange-200 px-4 py-2.5 flex items-start gap-2">
          <AlertTriangle size={13} className="text-orange-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-orange-700 font-medium line-clamp-1">
            <strong>Rework needed:</strong> {issue.rejectionNote}
          </p>
        </div>
      )}

      {/* Low remaining time alert banner (<= 25% SLA remaining or overdue) */}
      {isLowSlaTime && slaInfo && issue.status !== "resolved" && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between gap-2 text-xs text-red-800">
          <span className="font-bold flex items-center gap-1.5">
            <Clock size={12} className="text-red-600 flex-shrink-0" />
            Low Time Remaining ({slaInfo.pctRemaining}% left · {formatRemaining(slaInfo.remainingMs)})
          </span>
          {inJurisdiction && (
            <button
              type="button"
              onClick={() => onDelay(issue)}
              className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold hover:bg-red-700 transition-colors flex-shrink-0"
            >
              Request Extra Time
            </button>
          )}
        </div>
      )}

      <div className="p-4">
        {/* Top row: badges + SLA */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ color: catCfg.color, background: catCfg.bg }}>
              {catLabel(issue.category)}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>
              {sevLabel(issue.severity)}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ color: statCfg.color, background: statCfg.bg }}>
              {statusLabel(issue.status)}
            </span>
          </div>
          <SlaCountdown issue={issue} simOffset={simOffset} compact />
        </div>

        {/* Title + meta */}
        <p className="text-sm font-bold text-slate-900 leading-snug mb-1">{issue.title}</p>
        <div className="flex items-center gap-3 text-xs text-slate-500 mb-2.5 flex-wrap">
          <span>📍 {issue.landmark} · {issue.districtName ?? "Mysuru"} (Ward #{wardNo})</span>
          <span className="font-mono text-slate-400">{issue.ticketId}</span>
        </div>

        {/* NagaraPulse AI Brief + Fund Misuse Flag strip */}
        {ai && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold">
              <Sparkles size={10} /> AI: ₹{ai.estimatedTotalCostInr.toLocaleString("en-IN")} · {ai.workforce.totalWorkers} workers
            </span>
            {auditFlag && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 border border-red-300 text-red-700 font-bold">
                <ShieldAlert size={11} /> {t.aiFundMisuseAudit} (+{ai.fundMisuseAudit.variancePct}%)
              </span>
            )}
          </div>
        )}

        {/* Assigned officer chip + authority-set deadline */}
        {displayOfficerName && (
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">
              {displayOfficerName[0]}
            </div>
            <span className="text-xs font-semibold text-blue-700">{displayOfficerName}</span>
            <span className="text-xs text-slate-400 font-mono">{displayOfficerId}</span>
            {displayOfficerPhone && (
              <span className="text-[11px] font-mono text-emerald-700">+91 {displayOfficerPhone}</span>
            )}
          </div>
        )}
        {issue.deadline && issue.status !== "resolved" && (
          <p className="text-xs text-slate-500 mb-3 flex items-center gap-1">
            <Clock size={11} className="text-slate-400" />
            Due: <strong className="text-slate-800">{issue.deadline}</strong>
          </p>
        )}

        {issue.delayReason && issue.extraTimeLabel && (
          <div className="mb-2.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-900">
            <strong>⏱ Official Delay Update ({issue.extraTimeLabel}):</strong> {issue.delayReason}
          </div>
        )}

        {/* Confirmations */}
        {issue.confirmations > 0 && (
          <p className="text-xs text-slate-500 mb-3">👥 {issue.confirmations} community confirmations</p>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={() => onFocus(issue)}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <MapIcon size={12} /> {t.mapBtn}
          </button>
          {inJurisdiction ? (
            <>
              {needsAssign && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold hover:bg-amber-700 transition-colors shadow-sm">
                  <Users size={12} /> {t.verifyAndAssign} (#{wardNo})
                </button>
              )}
              {needsReview && (
                <button onClick={() => onReview(issue)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors shadow-sm">
                  <CheckCircle2 size={12} /> {t.stage2VerifyWork}
                </button>
              )}
              {awaitingCitizen && (
                <span className="px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-700">
                  {t.stage2VerifiedPendingCitizen}
                </span>
              )}
              {canReassign && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-600 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition-colors">
                  <RefreshCw size={12} /> {t.reassignBtn}
                </button>
              )}
              {isReopened && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-orange-600 text-white rounded-lg text-xs font-bold hover:bg-orange-700 transition-colors shadow-sm">
                  <RefreshCw size={12} /> {t.redispatchBtn}
                </button>
              )}
              {issue.status !== "resolved" && (
                <button
                  type="button"
                  onClick={() => onDelay(issue)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs font-semibold hover:bg-amber-100 transition-colors"
                >
                  <Clock size={12} /> {lang === "kn" ? "ವಿಳಂಬ ವರದಿ" : lang === "hi" ? "देरी रिपोर्ट" : "Report Delay / Extra Time"}
                </button>
              )}
            </>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
              {t.outOfJurisdiction} ({issue.wardName ?? ""})
            </span>
          )}

          {historyList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAudit((v) => !v)}
              className="ml-auto px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              {t.auditTrail} ({historyList.length}) {showAudit ? "▲" : "▼"}
            </button>
          )}
          {(issue.status === "proof_uploaded" || issue.status === "pending_approval" || issue.status === "resolved") && (
            <button
              type="button"
              onClick={() => void downloadAuthorityAuditPdf(issue, lang)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
              title="Download Authority Verification & Expense Audit PDF"
            >
              <FileDown size={11} /> 📄 Audit PDF
            </button>
          )}
          {issue.dispatchLink && (
            <>
              <button
                type="button"
                onClick={() => void downloadWorkOrderPdf(buildWorkOrderPdfInputFromIssue(issue, lang))}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                title={t.downloadWorkOrderPdf}
              >
                <FileDown size={11} /> 📄 PDF
              </button>
              <Link
                href={issue.dispatchLink}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition-colors"
                title={t.previewFieldTask}
              >
                <Smartphone size={11} /> {t.previewFieldTask} <ExternalLink size={10} />
              </Link>
              {displayOfficerPhone && (
                <a
                  href={buildWhatsAppSendUrl(displayOfficerPhone, dispatchMsgText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                  title={t.sendViaWhatsApp}
                >
                  WhatsApp <ExternalLink size={10} />
                </a>
              )}
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextToClipboard(dispatchMsgText);
                  if (ok) {
                    setCopiedRow(true);
                    setTimeout(() => setCopiedRow(false), 2000);
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                title="Copy Field Link & Message"
              >
                {copiedRow ? <Check size={10} className="text-emerald-600" /> : <Copy size={10} />}
                {copiedRow ? t.copiedFeedback : "Copy Field Link & Message"}
              </button>
            </>
          )}
        </div>

        {/* Stamped Resolution / Assignment Summary */}
        {(issue.resolvedBy || issue.assignedBy) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            {issue.assignedBy && (
              <span>
                {t.dispatchedBy} <strong>{issue.assignedBy}</strong>
                {issue.assignedById && <span className="font-mono text-slate-500"> [{issue.assignedById}]</span>}
              </span>
            )}
            {issue.resolvedBy && (
              <span>
                · {t.approvedClosedBy} <strong>{issue.resolvedBy}</strong>
                {issue.resolvedById && <span className="font-mono text-emerald-700"> [{issue.resolvedById}]</span>}
              </span>
            )}
          </div>
        )}

        {/* Synced Citizen Star Rating & Review Comment */}
        {(typeof issue.citizenRating === "number" || issue.citizenFeedback) && (
          <div className="mt-2.5 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-900">
                <Star size={12} className="fill-amber-400 text-amber-500" />
                Citizen Rating: {issue.citizenRating ?? 5}/5 ★
              </span>
              {issue.ratedAt && (
                <span className="text-[10px] font-mono text-emerald-700">
                  {new Date(issue.ratedAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                </span>
              )}
            </div>
            {issue.citizenFeedback && (
              <p className="text-xs text-emerald-800 italic leading-snug">
                &quot;{issue.citizenFeedback}&quot; — {issue.reportedBy}
              </p>
            )}
          </div>
        )}

        {/* Expandable Security Audit Trail */}
        {showAudit && historyList.length > 0 && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1.5">
            {historyList.map((entry, idx) => (
              <div key={idx} className="text-[11px] text-slate-600 flex items-start justify-between gap-2 bg-slate-50 rounded-lg px-2.5 py-1.5">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    {entry.by}
                    {entry.empId && <span className="ml-1 font-mono text-amber-700">[{entry.empId}]</span>}
                    {entry.designation && <span className="ml-1 text-slate-500">· {entry.designation}</span>}
                  </p>
                  <p className="text-slate-600">{entry.action}</p>
                  {entry.note && <p className="text-slate-500 italic mt-0.5">{entry.note}</p>}
                </div>
                <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                  {new Date(entry.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Authority Layout ─────────────────────────────────────────────────────
export default function AuthorityLayout() {
  const { user, logout } = useSession();
  const { issues, fieldStaff, getStaffActiveCount, latestDispatch, clearLatestDispatch, reportDelay, clearAllIssues } = useIssues();
  const { forCitizen, markRead } = useNotifications();
  const { t } = useLanguage();
  const router = useRouter();
  const authorityNotifs = forCitizen("authority").filter((n) => !n.read);

  const [view,         setView]         = useState<"triage" | "analytics" | "map" | "staff">("triage");
  const [filterStatus, setFilterStatus] = useState("all");
  const [jurisdictionScope, setJurisdictionScope] = useState<"mine" | "all">("mine");
  const [assignTarget, setAssignTarget] = useState<MapPinType | null>(null);
  const [reviewTarget, setReviewTarget] = useState<MapPinType | null>(null);
  const [delayTarget,  setDelayTarget]  = useState<MapPinType | null>(null);
  const [flyTarget,    setFlyTarget]    = useState<{ lat: number; lng: number; zoom: number } | null>(null);
  const [simOffset,    setSimOffset]    = useState(0);
  const [authProfileOpen, setAuthProfileOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const authorityStamp: OfficerStamp = {
    name: user?.name ?? "Ward Supervisor",
    empId: user?.empId,
    designation: user?.designation,
  };

  const authorityDistrictId = user?.districtId;
  const authorityDistrictName = user?.districtName ?? "Mysuru";

  const authorizedWards = user?.assignedWards?.length
    ? user.assignedWards
    : user?.wardName
    ? [user.wardName]
    : [];

  const isInJurisdiction = (issue: MapPinType) => {
    if (authorityDistrictId && issue.districtId) {
      return issue.districtId === authorityDistrictId;
    }
    return authorizedWards.length === 0 || authorizedWards.includes(issue.wardName ?? issue.ward ?? "");
  };

  const scopedIssues = jurisdictionScope === "mine"
    ? issues.filter(isInJurisdiction)
    : issues;

  const handleAdvanceSim  = (ms: number) => setSimOffset(p => p + ms);
  const handleResetSim    = () => setSimOffset(0);

  const handleLogout = () => { logout(); router.replace("/"); };

  // ── KPI calculations ──────────────────────────────────────────────────────
  const unassigned    = scopedIssues.filter(i => i.status === "submitted").length;
  const atRisk        = scopedIssues.filter(i => { const s = getSlaInfo(i, simOffset); return s && (s.status === "at_risk" || s.status === "breached"); }).length;
  const pendingReview = scopedIssues.filter(i => i.status === "proof_uploaded").length;
  const resolved      = scopedIssues.filter(i => i.status === "resolved").length;
  const resolutionRate = scopedIssues.length > 0 ? Math.round((resolved / scopedIssues.length) * 100) : 0;

  type KpiKey = "submitted" | "at_risk" | "proof_uploaded" | "resolved";
  const KPIs: { label: string; count: number; key: KpiKey; color: string; activeCls: string; icon: React.ReactNode; suffix?: string }[] = [
    { label: t.kpiUnassigned,    count: unassigned,     key: "submitted",      color: "#dc2626", activeCls: "bg-red-50 border-red-400 text-red-700",     icon: <AlertTriangle size={16} className="text-red-500" /> },
    { label: t.kpiSlaAtRisk,     count: atRisk,         key: "at_risk",        color: "#d97706", activeCls: "bg-amber-50 border-amber-400 text-amber-700",icon: <Clock size={16} className="text-amber-500" /> },
    { label: t.kpiStage2Verify,  count: pendingReview,  key: "proof_uploaded", color: "#2563eb", activeCls: "bg-blue-50 border-blue-400 text-blue-700",   icon: <CheckCircle2 size={16} className="text-blue-500" /> },
    { label: t.kpiClosedPct,     count: resolutionRate, key: "resolved",       color: "#059669", activeCls: "bg-emerald-50 border-emerald-400 text-emerald-700", icon: <TrendingUp size={16} className="text-emerald-500" />, suffix: "%" },
  ];

  // ── Filtered + sorted issue list ──────────────────────────────────────────
  const displayIssues = scopedIssues
    .filter(i => {
      if (filterStatus === "all")              return true;
      if (filterStatus === "submitted")        return i.status === "submitted";
      if (filterStatus === "assigned")         return i.status === "assigned" || i.status === "under_inspection";
      if (filterStatus === "work_in_progress") return i.status === "work_in_progress" || i.status === "reopened";
      if (filterStatus === "at_risk")          return (() => { const s = getSlaInfo(i, simOffset); return !!s && (s.status === "at_risk" || s.status === "breached"); })();
      if (filterStatus === "proof_uploaded")   return i.status === "proof_uploaded";
      if (filterStatus === "pending_approval") return i.status === "pending_approval";
      if (filterStatus === "resolved")         return i.status === "resolved";
      return true;
    })
    .sort((a, b) => {
      // Unassigned → reopened → critical → high
      if (a.status === "submitted"  && b.status !== "submitted")  return -1;
      if (b.status === "submitted"  && a.status !== "submitted")  return 1;
      if (a.status === "reopened"   && b.status !== "reopened")   return -1;
      if (b.status === "reopened"   && a.status !== "reopened")   return 1;
      const sevOrd = { critical: 0, high: 1, medium: 2, low: 3 };
      return sevOrd[a.severity] - sevOrd[b.severity];
    });

  const mapFilters: MapFilters = { status: "all", category: "", search: "", ward: "" };

  return (
    <div className="flex flex-col overflow-hidden bg-slate-50 w-full max-w-full" style={{ height: "100dvh" }}>
      {/* ── Header ── */}
      <header
        className="bg-gradient-to-r from-amber-900 to-amber-800 text-white px-2.5 sm:px-6 flex items-center gap-1.5 sm:gap-3 shadow-lg flex-shrink-0 w-full max-w-full overflow-x-hidden"
        style={{ height: 64 }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/25 border border-amber-400/40 flex items-center justify-center">
            <span className="text-amber-200 font-black text-xs">NP</span>
          </div>
          <span className="font-extrabold text-base tracking-tight hidden sm:block">
            Nagar<span className="text-amber-300">Pulse</span>
          </span>
        </div>

        {/* Verified Official Badge, Designation & Jurisdiction Lock */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-white/[0.1] border border-white/20 rounded-xl px-2 sm:px-3 py-1 sm:py-1.5 ml-0.5 sm:ml-1 min-w-0 max-w-[145px] sm:max-w-none">
          <Shield size={13} className="text-amber-300 flex-shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-white whitespace-nowrap truncate">
                {user?.name ?? "Ward Supervisor"}
              </span>
              {user?.empId && (
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  {user.empId}
                </span>
              )}
              {user?.designation && (
                <span className="hidden md:inline text-[11px] text-amber-100/90 font-medium">
                  · {user.designation}
                </span>
              )}
            </div>
            <p className="text-[10px] text-emerald-200 font-semibold truncate">
              🔒 {t.districtLock} {authorityDistrictName} ({authorizedWards.length || 1} {t.wardsLabel})
            </p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Global Language Switcher */}
        <LanguageSwitcher dark />

        {/* View toggle (desktop header) */}
        <div className="hidden lg:flex items-center gap-1 bg-black/20 rounded-xl p-1">
          <button onClick={() => setView("triage")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${view === "triage" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <LayoutList size={13} /> {t.triageTab}
          </button>
          <button onClick={() => setView("analytics")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${view === "analytics" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <BarChart3 size={13} /> {t.analytics3dTab}
          </button>
          <button onClick={() => setView("staff")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${view === "staff" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <Users size={13} /> {t.wardSubordinatesTab}
          </button>
          <button onClick={() => setView("map")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${view === "map" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <MapIcon size={13} /> {t.mapBtn}
          </button>
        </div>

        {/* Clickable Avatar → Edit Profile */}
        <button
          type="button"
          onClick={() => setAuthProfileOpen(true)}
          title="Edit Profile"
          aria-label="Edit Authority Profile"
          className="hidden sm:flex w-8 h-8 rounded-full bg-amber-600 hover:bg-amber-500 items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ring-amber-400/40 transition-colors cursor-pointer"
        >
          {user?.initials ?? "AU"}
        </button>

        {/* Reset / Clear All Reports */}
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            title="Reset / Clear All Reports (Demo Prep)"
            className="hidden sm:flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg border border-red-400/40 text-red-300/80 hover:text-red-200 hover:bg-red-900/30 transition-colors text-xs font-semibold flex-shrink-0"
          >
            <RefreshCw size={13} />
            <span className="hidden lg:block">Reset Reports</span>
          </button>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 bg-red-900/60 border border-red-400/50 rounded-lg px-2 py-1 flex-shrink-0">
            <span className="text-xs text-red-200 font-semibold whitespace-nowrap">Wipe all?</span>
            <button
              onClick={() => { clearAllIssues(); setConfirmReset(false); }}
              className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-xs font-bold transition-colors"
            >Yes</button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded text-xs font-semibold transition-colors"
            >Cancel</button>
          </div>
        )}

        <button onClick={handleLogout}
          className="flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold flex-shrink-0">
          <LogOut size={14} /><span className="hidden sm:block">{t.logout}</span>
        </button>
      </header>      {/* Mobile view toggle bar (prevents header overflow on 360px–430px screens) */}
      <div className="lg:hidden flex items-center gap-1 bg-amber-950 text-white px-2 py-1.5 overflow-x-auto flex-shrink-0 border-t border-white/10">
        <button onClick={() => setView("triage")}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${view === "triage" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
          <LayoutList size={13} /> {t.triageTab}
        </button>
        <button onClick={() => setView("analytics")}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${view === "analytics" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
          <BarChart3 size={13} /> {t.analytics3dTab}
        </button>
        <button onClick={() => setView("staff")}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${view === "staff" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
          <Users size={13} /> {t.wardSubordinatesTab}
        </button>
        <button onClick={() => setView("map")}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${view === "map" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
          <MapIcon size={13} /> {t.mapBtn}
        </button>
      </div>

      {simOffset > 0 && (
        <TimeDemoBar simOffset={simOffset} onAdvance={handleAdvanceSim} onReset={handleResetSim} />
      )}

      {/* Automated SMS / WhatsApp Field Dispatch Alert Toast */}
      {latestDispatch && (
        <SmsToast
          key={latestDispatch.id}
          dispatch={latestDispatch}
          onDismiss={clearLatestDispatch}
        />
      )}

      {/* Live Proof-Submitted Alert Banner for Authority */}
      {authorityNotifs.length > 0 && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 text-xs text-blue-900 font-semibold min-w-0">
            <Bell size={13} className="text-blue-600 flex-shrink-0" />
            <span className="truncate">{authorityNotifs[0].message}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = issues.find((i) => i.id === authorityNotifs[0].issueId);
                  markRead(authorityNotifs[0].id);
                  if (target) setReviewTarget(target);
                }}
                className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors"
              >
                {t.reviewProofBtn}
              </button>
            <button
              type="button"
              onClick={() => markRead(authorityNotifs[0].id)}
              className="text-blue-400 hover:text-blue-700"
              aria-label="Dismiss alert"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {view === "triage" ? (
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* ── KPI tiles ── */}
          <div className="flex-shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-white border-b border-slate-200">
            {KPIs.map((kpi) => {
              const isActive = filterStatus === kpi.key;
              return (
                <button key={kpi.key}
                  onClick={() => setFilterStatus(isActive ? "all" : kpi.key)}
                  className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border-2 transition-all ${
                    isActive ? `${kpi.activeCls} shadow-sm scale-[1.02]` : "bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {kpi.icon}
                  <span className={`text-xl font-black tabular-nums leading-none ${kpi.key === "at_risk" && atRisk > 0 ? "at-risk-pulse" : ""}`} style={isActive ? { color: kpi.color } : {}}>
                    {kpi.count}{kpi.suffix ?? ""}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-center leading-tight opacity-80">
                    {kpi.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Officer workload (live ward roster) ── */}
          <div className="flex-shrink-0 flex gap-2 px-3 py-2 bg-white border-b border-slate-200 overflow-x-auto items-center">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wide flex-shrink-0">{t.wardOfficers}</span>
            {fieldStaff
              .filter((sub) => !authorityDistrictId || sub.districtId === authorityDistrictId)
              .map((sub) => {
                const load = getStaffActiveCount(sub.empId);
                return (
                  <div key={sub.id}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold flex-shrink-0 ${
                      !sub.isActive ? "bg-slate-50 border-slate-200 text-slate-400 opacity-75" :
                      load >= 2 ? "bg-amber-50 border-amber-200 text-amber-700" :
                      "bg-emerald-50 border-emerald-200 text-emerald-700"
                    }`}>
                    <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">{sub.avatar}</span>
                    <span>{sub.name.split(" ")[0]}</span>
                    <span className="font-black tabular-nums">{sub.isActive ? load : "Off"}</span>
                    {load >= 3 && <TrendingDown size={11} />}
                  </div>
                );
              })}
            <button
              type="button"
              onClick={() => setView("staff")}
              className="ml-auto px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors flex-shrink-0"
            >
              {t.manageStaff}
            </button>
          </div>

          {/* ── Issue list ── */}
          <div className="flex-1 overflow-y-auto">
            <WardHotspotIntelligence
              districtName={authorityDistrictName}
              districtIssues={scopedIssues}
              fieldStaff={fieldStaff.filter((s) => !authorityDistrictId || s.districtId === authorityDistrictId)}
              simOffset={simOffset}
            />
            <div className="flex items-center justify-between px-4 py-2.5 sticky top-0 bg-slate-50/95 backdrop-blur-sm border-b border-slate-100 z-10 gap-2 flex-wrap">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                {displayIssues.length} {t.issuesCountLabel}
                {filterStatus !== "all" && (
                  <span className="ml-2 text-amber-600 normal-case font-semibold">— {t.filteredLabel}</span>
                )}
              </p>
              <div className="flex items-center gap-2">
                <div className="flex bg-slate-200/70 rounded-lg p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setJurisdictionScope("mine")}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      jurisdictionScope === "mine" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    🔒 {authorityDistrictName} {t.districtOnlyScope}
                  </button>
                  <button
                    type="button"
                    onClick={() => setJurisdictionScope("all")}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      jurisdictionScope === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    {t.allDistrictsReadOnly}
                  </button>
                </div>
                {filterStatus !== "all" && (
                  <button onClick={() => setFilterStatus("all")}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1">
                    <X size={11} /> {t.clearBtn}
                  </button>
                )}
              </div>
            </div>

            {displayIssues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400 space-y-3">
                <CheckCircle2 size={48} className="opacity-20" />
                <p className="text-sm font-semibold">{t.allClearFilter}</p>
                <button onClick={() => setFilterStatus("all")} className="text-xs text-amber-600 font-semibold hover:underline">
                  {t.showAllIssues}
                </button>
              </div>
            ) : (
              <div className="p-3 space-y-2.5">
                {displayIssues.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 space-y-3 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                      <CheckCircle2 size={28} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-bold text-slate-500">No reports yet</p>
                    <p className="text-xs text-slate-400 max-w-xs">
                      {scopedIssues.length === 0 && issues.length === 0
                        ? "Submit a civic issue as a Citizen to see it appear here."
                        : "No issues match the current filter. Try changing the status filter above."}
                    </p>
                  </div>
                ) : (
                  displayIssues.map(issue => (
                    <IssueRow key={issue.id} issue={issue} simOffset={simOffset}
                      inJurisdiction={isInJurisdiction(issue)}
                      onAssign={i => setAssignTarget(i)}
                      onReview={i => setReviewTarget(i)}
                      onDelay={i => setDelayTarget(i)}
                      onFocus={i => { setFlyTarget({ lat: i.lat, lng: i.lng, zoom: 16 }); setView("map"); }} />
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      ) : view === "analytics" ? (
        <Governance3DAnalytics
          issues={issues}
          authorityDistrictId={authorityDistrictId}
          authorityDistrictName={authorityDistrictName}
          simOffset={simOffset}
          onFilterTriage={(statusKey) => {
            setFilterStatus(statusKey);
            setView("triage");
          }}
        />
      ) : view === "staff" ? (
        <FieldStaffPanel
          districtId={authorityDistrictId ?? "mysuru"}
          districtName={authorityDistrictName}
          authorityWardId={user?.wardId ?? "mys_03"}
          authorityWardName={user?.wardName ?? "Ward 24 • Kuvempunagar"}
          assignedWards={authorizedWards}
        />
      ) : (
        /* ── Map view ── */
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-shrink-0 bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-900">
              {t.wardOverviewMap} — <span className="font-black tabular-nums">{issues.length}</span> {t.totalIssuesWord}
            </p>
            <button onClick={() => setView("triage")}
              className="flex items-center gap-1 text-xs text-amber-700 font-semibold hover:text-amber-900 transition-colors">
              <ArrowLeft size={12} /> {t.backToTriage}
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <LeafletMap issues={scopedIssues} filters={mapFilters} flyTarget={flyTarget}
              onPinClick={i => {
                setFlyTarget({ lat: i.lat, lng: i.lng, zoom: 16 });
                if (!isInJurisdiction(i)) return;
                if (i.status === "proof_uploaded") setReviewTarget(i);
                else if (i.status === "submitted") setAssignTarget(i);
              }} />
          </div>
        </div>
      )}

      {/* ── Drawers & Modals ── */}
      <AnimatePresence>
        {assignTarget && (
          <AssignDrawer issue={assignTarget} authorityStamp={authorityStamp}
            authorityWardName={user?.wardName ?? "Ward 24 • Kuvempunagar"}
            onOpenStaffManager={() => setView("staff")}
            onClose={() => setAssignTarget(null)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reviewTarget && (
          <ProofReview issue={reviewTarget} authorityStamp={authorityStamp}
            onClose={() => setReviewTarget(null)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {delayTarget && (
          <DelayReportModal
            ticketId={delayTarget.ticketId}
            issueTitle={delayTarget.title}
            onClose={() => setDelayTarget(null)}
            onSubmit={(reason, extraHours, extraTimeLabel) => {
              reportDelay(
                delayTarget.id,
                reason,
                extraHours,
                extraTimeLabel,
                authorityStamp,
                "authority",
              );
            }}
          />
        )}
      </AnimatePresence>

      {/* Authority Edit Profile Modal */}
      <AnimatePresence>
        {authProfileOpen && user && (
          <EditProfileModal user={user} onClose={() => setAuthProfileOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
