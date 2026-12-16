"use client";
import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { useSession } from "@/lib/session";
import { useIssues, OfficerStamp } from "@/lib/issueStore";
import { useRouter } from "next/navigation";
import { MapPin as MapPinType } from "@/lib/mockData";
import { CATEGORY_CONFIG, STATUS_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { getSlaInfo } from "@/lib/slaUtils";
import { useLanguage } from "@/lib/languageStore";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import SlaCountdown from "@/components/SlaCountdown";
import GeoVerifyBadge from "@/components/GeoVerifyBadge";
import TimeDemoBar from "@/components/TimeDemoBar";
import { MapFilters } from "@/components/dashboard/MapFilterBar";
import {
  LogOut, Map as MapIcon, ClipboardList, CheckCircle2, AlertTriangle,
  Camera, Upload, X, Loader2, Play, ArrowLeft, MapPin, Navigation,
  FileText, ChevronDown, ChevronUp, RefreshCw,
} from "lucide-react";

const LeafletMap = dynamic(() => import("@/components/dashboard/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-slate-100">
      <p className="text-sm text-slate-400 animate-pulse">Loading map…</p>
    </div>
  ),
});

type TabKey = "assigned" | "in_progress" | "reopened" | "done";

const TAB_CFG: { key: TabKey; label: string; activeCls: string }[] = [
  { key: "assigned",    label: "Assigned",    activeCls: "bg-violet-600 text-white" },
  { key: "in_progress", label: "In Progress", activeCls: "bg-blue-600 text-white" },
  { key: "reopened",    label: "⚠ Reopened",  activeCls: "bg-orange-500 text-white" },
  { key: "done",        label: "Done",        activeCls: "bg-emerald-600 text-white" },
];

function tabMatch(issue: MapPinType, tab: TabKey): boolean {
  if (tab === "assigned")    return issue.status === "assigned";
  if (tab === "in_progress") return issue.status === "work_in_progress";
  if (tab === "reopened")    return issue.status === "reopened";
  return issue.status === "resolved" || issue.status === "proof_uploaded";
}

function priorityBorderCls(issue: MapPinType): string {
  if (issue.priority === "critical_sla" || issue.severity === "critical") return "border-l-4 border-l-red-500";
  if (issue.priority === "urgent"       || issue.severity === "high")     return "border-l-4 border-l-amber-500";
  return "border-l-4 border-l-slate-200";
}

// ── Demo after-photo gallery ──────────────────────────────────────────────────
const DEMO_AFTERS = [
  "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
  "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
];

// ── Proof Submission Drawer ───────────────────────────────────────────────────
function ProofDrawer({ issue, officerStamp, onClose }: {
  issue: MapPinType; officerStamp: OfficerStamp; onClose: () => void;
}) {
  const { submitProof } = useIssues();
  const [afterImg,    setAfterImg]   = useState("");
  const [notes,       setNotes]      = useState("");
  const [submitting,  setSubmitting] = useState(false);
  const [locating,    setLocating]   = useState(false);
  const [proofLat,    setProofLat]   = useState<number | undefined>();
  const [proofLng,    setProofLng]   = useState<number | undefined>();
  const [geoMsg,      setGeoMsg]     = useState("");

  const handleGetLocation = () => {
    setLocating(true);
    navigator.geolocation?.getCurrentPosition(
      pos => {
        setProofLat(pos.coords.latitude);
        setProofLng(pos.coords.longitude);
        setGeoMsg(`📍 ${pos.coords.latitude.toFixed(4)}°N, ${pos.coords.longitude.toFixed(4)}°E`);
        setLocating(false);
      },
      () => {
        // Simulate near-site for demo
        setProofLat(issue.lat + (Math.random() - 0.5) * 0.001);
        setProofLng(issue.lng + (Math.random() - 0.5) * 0.001);
        setGeoMsg("📍 Location simulated (demo)");
        setLocating(false);
      },
      { timeout: 6000 },
    );
  };

  const handleSubmit = async () => {
    if (!afterImg || !notes.trim()) return;
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 900));
    submitProof(issue.id, afterImg, notes, officerStamp, proofLat, proofLng);
    setSubmitting(false);
    onClose();
  };

  const canSubmit = !!afterImg && notes.trim().length > 0;

  return (
    <motion.div className="fixed inset-0 z-[600] flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col z-10"
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-blue-700 to-blue-800 text-white flex-shrink-0">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base">Submit Resolution Proof</p>
            <p className="text-xs text-blue-200 mt-0.5 font-mono">{issue.ticketId}</p>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Original report */}
          <div className="mx-4 mt-4">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Original Report — Before</p>
            <div className="rounded-2xl overflow-hidden border border-slate-200 h-36 shadow-sm">
              <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="p-4 space-y-5">
            {/* After photo picker */}
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2.5">
                Completion Photo — After <span className="text-red-500">*</span>
              </p>
              {afterImg ? (
                <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-400 h-36 shadow-sm">
                  <img src={afterImg} alt="After" className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">AFTER ✓</span>
                  <button onClick={() => setAfterImg("")}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors">
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-300 rounded-2xl p-5 bg-slate-50">
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <Camera size={20} className="text-slate-400" />
                    <p className="text-sm text-slate-500 font-medium">Pick a demo completion photo</p>
                  </div>
                  <div className="flex gap-2 justify-center">
                    {DEMO_AFTERS.map((url, i) => (
                      <button key={i} onClick={() => setAfterImg(url)}
                        className="rounded-xl overflow-hidden border-2 border-slate-200 hover:border-emerald-400 transition-colors shadow-sm">
                        <img src={url} alt="" className="w-20 h-14 object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* GPS location */}
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">On-Site Location</p>
              {geoMsg ? (
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                  <CheckCircle2 size={14} className="text-emerald-600 flex-shrink-0" />
                  <p className="text-xs text-emerald-700 font-medium">{geoMsg}</p>
                </div>
              ) : (
                <button type="button" onClick={handleGetLocation} disabled={locating}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-blue-50 border-2 border-blue-200 text-blue-700 rounded-xl text-sm font-semibold hover:bg-blue-100 disabled:opacity-60 transition-colors">
                  {locating
                    ? <><Loader2 size={15} className="animate-spin" /> Detecting location…</>
                    : <><Navigation size={15} /> Capture My Location</>
                  }
                </button>
              )}
            </div>

            {/* Field notes */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                Field Notes <span className="text-red-500">*</span>
              </label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4}
                placeholder="Describe the work completed, materials used, and current state of the site…"
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:border-blue-400 resize-none transition-colors" />
            </div>

            {/* Rejection note if this is a redo */}
            {issue.rejectionNote && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <p className="text-xs font-bold text-orange-800 mb-1 uppercase tracking-wide">⚠ Authority Feedback</p>
                <p className="text-sm text-orange-700 leading-relaxed">{issue.rejectionNote}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 border-t border-slate-200 flex gap-3 flex-shrink-0">
          <button onClick={onClose}
            className="flex-1 py-3.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={submitting || !canSubmit}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm">
            {submitting
              ? <><Loader2 size={15} className="animate-spin" /> Submitting…</>
              : <><Upload size={15} /> Submit Proof</>
            }
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Task Card ─────────────────────────────────────────────────────────────────
function TaskCard({ issue, officerStamp, onFocus, simOffset = 0 }: {
  issue: MapPinType; officerStamp: OfficerStamp; onFocus: (i: MapPinType) => void; simOffset?: number;
}) {
  const { acknowledgeIssue } = useIssues();
  const { t, catLabel, sevLabel, statusLabel } = useLanguage();
  const [proofOpen, setProofOpen] = useState(false);
  const [expanded,  setExpanded]  = useState(false);
  const [acking,    setAcking]    = useState(false);

  const catCfg  = CATEGORY_CONFIG[issue.category];
  const sevCfg  = SEVERITY_CONFIG[issue.severity];
  const statCfg = STATUS_CONFIG[issue.status];

  const isAssigned = issue.status === "assigned";
  const isWIP      = issue.status === "work_in_progress";
  const isReopened = issue.status === "reopened";
  const isDone     = issue.status === "resolved" || issue.status === "proof_uploaded";

  const handleAck = async () => {
    setAcking(true);
    await new Promise(r => setTimeout(r, 600));
    acknowledgeIssue(issue.id, officerStamp);
    setAcking(false);
  };

  return (
    <>
      <motion.div
        layout
        className={`bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm ${priorityBorderCls(issue)}`}
      >
        {/* Rejection / feedback banner */}
        {isReopened && issue.rejectionNote && (
          <div className="bg-orange-50 border-b border-orange-200 px-4 py-3 flex items-start gap-2.5">
            <AlertTriangle size={14} className="text-orange-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-orange-800 mb-0.5">Authority Feedback — Redo Required</p>
              <p className="text-xs text-orange-700 line-clamp-2">{issue.rejectionNote}</p>
            </div>
          </div>
        )}

        <div className="p-4">
          {/* Badges row */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: catCfg.color, background: catCfg.bg }}>
                {catLabel(issue.category)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>
                {sevLabel(issue.severity)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ color: statCfg.color, background: statCfg.bg }}>
                {statusLabel(issue.status)}
              </span>
            </div>
            <button onClick={() => setExpanded(v => !v)}
              className="text-slate-400 hover:text-slate-600 flex-shrink-0 p-1 transition-colors">
              {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          {/* Title */}
          <p className="text-base font-bold text-slate-900 leading-snug mb-1">{issue.title}</p>
          <p className="text-xs text-slate-500 mb-3">📍 {issue.landmark}</p>

          {/* SLA countdown */}
          <div className="mb-4">
            <SlaCountdown issue={issue} simOffset={simOffset} compact />
          </div>

          {/* Deadline */}
          {issue.deadline && !isDone && (
            <p className="text-xs text-slate-500 mb-3 font-medium">
              Due: <strong className="text-slate-800">{issue.deadline}</strong>
            </p>
          )}

          {/* Geo badge if proof submitted */}
          {issue.proofGeoVerified !== undefined && issue.proofGeoDistanceM !== undefined && (
            <div className="mb-3">
              <GeoVerifyBadge verified={issue.proofGeoVerified} distanceM={issue.proofGeoDistanceM} compact />
            </div>
          )}

          {/* Action buttons — large, thumb-friendly */}
          <div className="flex gap-2">
            <button onClick={() => onFocus(issue)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
              <MapIcon size={15} /> {t.mapBtn}
            </button>

            {isAssigned && (
              <button onClick={handleAck} disabled={acking}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-60 transition-colors shadow-sm">
                {acking ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                {acking ? t.startingBtn : t.startWorkBtn}
              </button>
            )}

            {(isWIP || isReopened) && (
              <button onClick={() => setProofOpen(true)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors shadow-sm">
                <Upload size={15} /> {t.submitProofBtn}
              </button>
            )}

            {issue.status === "proof_uploaded" && (
              <div className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-50 border border-cyan-300 text-cyan-700 rounded-xl text-sm font-semibold">
                <CheckCircle2 size={15} /> {t.awaitingReview}
              </div>
            )}

            {issue.status === "resolved" && (
              <div className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-50 border border-emerald-300 text-emerald-700 rounded-xl text-sm font-semibold">
                <CheckCircle2 size={15} /> {statusLabel("resolved")}
              </div>
            )}
          </div>
        </div>

        {/* Expandable detail */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 border-t border-slate-100 pt-4 space-y-3">
                {/* Before photo */}
                <div className="rounded-xl overflow-hidden h-36 border border-slate-200">
                  <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
                </div>
                {/* Description */}
                {issue.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">{issue.description}</p>
                )}
                {/* Field notes (if already submitted) */}
                {issue.fieldNotes && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5">
                    <p className="text-xs font-bold text-blue-800 mb-1 uppercase tracking-wide">Your Field Notes</p>
                    <p className="text-xs text-blue-700">{issue.fieldNotes}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {proofOpen && (
          <ProofDrawer issue={issue} officerStamp={officerStamp} onClose={() => setProofOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

// ── Main Subordinate Layout ───────────────────────────────────────────────────
export default function SubordinateLayout() {
  const { user, logout } = useSession();
  const { issues } = useIssues();
  const { t } = useLanguage();
  const router = useRouter();

  const TAB_CFG_LOCAL: { key: TabKey; label: string; activeCls: string }[] = [
    { key: "assigned",    label: t.assignedTab,    activeCls: "bg-violet-600 text-white" },
    { key: "in_progress", label: t.inProgressTab,  activeCls: "bg-blue-600 text-white" },
    { key: "reopened",    label: t.reopenedTab,    activeCls: "bg-orange-500 text-white" },
    { key: "done",        label: t.doneTab,        activeCls: "bg-emerald-600 text-white" },
  ];

  const [tab,       setTab]       = useState<TabKey>("assigned");
  const [view,      setView]      = useState<"tasks" | "map">("tasks");
  const [flyTarget, setFlyTarget] = useState<{ lat: number; lng: number; zoom: number } | null>(null);
  const [simOffset, setSimOffset] = useState(0);

  const handleAdvanceSim = (ms: number) => setSimOffset(p => p + ms);
  const handleResetSim   = () => setSimOffset(0);

  const handleLogout = () => { logout(); router.replace("/"); };

  const officerStamp: OfficerStamp = {
    name: user?.name ?? "Field Officer",
    empId: user?.empId,
    designation: user?.designation,
  };

  // Show issues assigned to this officer (empId or officer name match in jurisdiction)
  const empId = user?.empId ?? "";
  const myIssues = issues.filter(i =>
    empId
      ? i.assignedToId === empId || (user?.name ? i.assignedTo === user.name : false)
      : i.assignedTo !== undefined
  );

  const counts: Record<TabKey, number> = {
    assigned:    myIssues.filter(i => i.status === "assigned").length,
    in_progress: myIssues.filter(i => i.status === "work_in_progress").length,
    reopened:    myIssues.filter(i => i.status === "reopened").length,
    done:        myIssues.filter(i => i.status === "resolved" || i.status === "proof_uploaded").length,
  };

  const tabIssues = myIssues
    .filter(i => tabMatch(i, tab))
    .sort((a, b) => {
      if (a.status === "reopened" && b.status !== "reopened") return -1;
      if (b.status === "reopened" && a.status !== "reopened") return 1;
      const sevOrd = { critical: 0, high: 1, medium: 2, low: 3 };
      return sevOrd[a.severity] - sevOrd[b.severity];
    });

  const mapFilters: MapFilters = { status: "all", category: "", search: "", ward: "" };

  return (
    <div className="flex flex-col overflow-hidden bg-slate-50 w-full max-w-full" style={{ height: "100dvh" }}>
      {/* ── Header ── */}
      <header
        className="bg-gradient-to-r from-blue-900 to-blue-800 text-white px-2.5 sm:px-6 flex items-center gap-1.5 sm:gap-3 shadow-lg flex-shrink-0 w-full max-w-full overflow-x-hidden"
        style={{ height: 64 }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-8 h-8 rounded-xl bg-blue-500/25 border border-blue-400/40 flex items-center justify-center">
            <span className="text-blue-200 font-black text-xs">NP</span>
          </div>
          <span className="font-extrabold text-base tracking-tight hidden sm:block">
            Nagar<span className="text-blue-300">Pulse</span>
          </span>
        </div>

        {/* Verified Official Badge, Designation & Jurisdiction Lock */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-white/[0.1] border border-white/20 rounded-xl px-2 sm:px-3 py-1 sm:py-1.5 ml-0.5 sm:ml-1 min-w-0 max-w-[145px] sm:max-w-none">
          <FileText size={13} className="text-blue-300 flex-shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-white whitespace-nowrap truncate">
                {user?.name ?? "Field Officer"}
              </span>
              {user?.empId && (
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-400/20 text-blue-100 border border-blue-300/30">
                  {user.empId}
                </span>
              )}
              {user?.designation && (
                <span className="hidden md:inline text-[11px] text-blue-100/90 font-medium">
                  · {user.designation}
                </span>
              )}
            </div>
            <p className="text-[10px] text-emerald-200 font-semibold truncate">
              🔒 Jurisdiction Lock: {user?.wardName}{user?.department ? ` · ${user.department}` : ""}
            </p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Global Language Switcher */}
        <LanguageSwitcher dark />

        {/* View toggle (desktop) */}
        <div className="hidden sm:flex items-center gap-1 bg-black/20 rounded-xl p-1">
          <button onClick={() => setView("tasks")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === "tasks" ? "bg-white/20 text-white" : "text-blue-200 hover:text-white"}`}>
            <ClipboardList size={13} /> {t.tasksTab}
          </button>
          <button onClick={() => setView("map")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === "map" ? "bg-white/20 text-white" : "text-blue-200 hover:text-white"}`}>
            <MapIcon size={13} /> {t.mapBtn}
          </button>
        </div>

        {/* Avatar */}
        <div className="hidden sm:flex w-8 h-8 rounded-full bg-blue-600 items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ring-blue-400/40">
          {user?.initials ?? "JE"}
        </div>

        <button onClick={handleLogout}
          className="flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold flex-shrink-0">
          <LogOut size={14} /><span className="hidden sm:block">{t.logout}</span>
        </button>
      </header>

      {/* Mobile view toggle bar */}
      <div className="sm:hidden flex items-center gap-1.5 bg-blue-950 text-white px-2.5 py-1.5 border-t border-white/10 flex-shrink-0">
        <button onClick={() => setView("tasks")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors ${view === "tasks" ? "bg-white/20 text-white" : "text-blue-200 hover:text-white"}`}>
          <ClipboardList size={13} /> {t.tasksTab}
        </button>
        <button onClick={() => setView("map")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors ${view === "map" ? "bg-white/20 text-white" : "text-blue-200 hover:text-white"}`}>
          <MapIcon size={13} /> {t.mapBtn}
        </button>
      </div>

      {simOffset > 0 && (
        <TimeDemoBar simOffset={simOffset} onAdvance={handleAdvanceSim} onReset={handleResetSim} />
      )}

      {view === "tasks" ? (
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Stats strip */}
          <div className="flex-shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-0 bg-white border-b border-slate-200">
            {TAB_CFG_LOCAL.map(tCfg => (
              <div key={tCfg.key} className="flex flex-col items-center justify-center py-3 border-r border-slate-100 last:border-r-0">
                <span className={`text-xl font-black tabular-nums ${
                  tCfg.key === "reopened" && counts[tCfg.key] > 0 ? "text-orange-600" :
                  tCfg.key === "assigned" && counts[tCfg.key] > 0 ? "text-violet-600" : "text-slate-700"
                }`}>{counts[tCfg.key]}</span>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mt-0.5 text-center leading-tight px-1">{tCfg.label.replace("⚠ ", "")}</span>
              </div>
            ))}
          </div>

          {/* Tab bar */}
          <div className="flex-shrink-0 flex gap-1.5 px-3 py-2 bg-white border-b border-slate-200 overflow-x-auto">
            {TAB_CFG_LOCAL.map(tCfg => (
              <button key={tCfg.key} onClick={() => setTab(tCfg.key)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === tCfg.key ? tCfg.activeCls : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}>
                {tCfg.label}
                {counts[tCfg.key] > 0 && (
                  <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center tabular-nums ${
                    tab === tCfg.key ? "bg-white/25" : "bg-slate-300 text-slate-700"
                  }`}>{counts[tCfg.key] > 9 ? "9+" : counts[tCfg.key]}</span>
                )}
              </button>
            ))}
          </div>

          {/* Task list */}
          <div className="flex-1 overflow-y-auto">
            {tab === "reopened" && counts.reopened > 0 && (
              <div className="mx-3 mt-3 flex items-start gap-2 bg-red-50 border-2 border-red-300 rounded-xl px-4 py-3">
                <AlertTriangle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm font-bold text-red-700 leading-snug">
                  ⚠ {counts.reopened} issue{counts.reopened > 1 ? "s" : ""} returned for rework — Authority requires correction
                </p>
              </div>
            )}
            {tabIssues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400 space-y-3">
                <CheckCircle2 size={48} className="opacity-20" />
                <p className="text-sm font-semibold">
                  {tab === "done" ? "No completed tasks yet" : "No tasks in this queue"}
                </p>
                <p className="text-xs opacity-70">
                  {tab === "assigned" ? "New assignments will appear here" : "Great work staying on top of things!"}
                </p>
              </div>
            ) : (
              <div className="p-3 space-y-3">
                {tabIssues.map(issue => (
                  <TaskCard key={issue.id} issue={issue} simOffset={simOffset}
                    officerStamp={officerStamp}
                    onFocus={i => { setFlyTarget({ lat: i.lat, lng: i.lng, zoom: 16 }); setView("map"); }} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ── Map view ── */
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-shrink-0 bg-blue-50 border-b border-blue-200 px-4 py-2.5 flex items-center justify-between">
            <p className="text-xs font-semibold text-blue-900">
              {t.myAssignedIssues} — <span className="font-black tabular-nums">{myIssues.length}</span>
            </p>
            <button onClick={() => setView("tasks")}
              className="flex items-center gap-1 text-xs text-blue-700 font-semibold hover:text-blue-900 transition-colors">
              <ArrowLeft size={12} /> {t.backToTasks}
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <LeafletMap issues={myIssues} filters={mapFilters} flyTarget={flyTarget}
              onPinClick={i => setFlyTarget({ lat: i.lat, lng: i.lng, zoom: 16 })} />
          </div>
        </div>
      )}
    </div>
  );
}
