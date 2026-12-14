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
  Star, Sparkles, UserCheck,
} from "lucide-react";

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

// ── Assign & Dispatch Drawer ──────────────────────────────────────────────────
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
  const { assignIssue, fieldStaff, getStaffActiveCount, getStaffRating, updateDispatchDelivery } = useIssues();

  const targetDepts = CATEGORY_TO_DEPARTMENTS[issue.category];
  const issueWard = issue.wardName ?? issue.ward ?? authorityWardName;

  const activeWardStaff = fieldStaff.filter(
    (s) => s.isActive && s.wardName === issueWard,
  );
  const deptMatchedStaff = activeWardStaff.filter((s) =>
    targetDepts.includes(s.department),
  );

  const sortStaff = (list: Subordinate[]) =>
    [...list].sort((a, b) => {
      const aMatch = targetDepts.includes(a.department) ? 0 : 1;
      const bMatch = targetDepts.includes(b.department) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      const loadDiff = getStaffActiveCount(a.empId) - getStaffActiveCount(b.empId);
      if (loadDiff !== 0) return loadDiff;
      return getStaffRating(b) - getStaffRating(a);
    });

  const sortedMatched = sortStaff(deptMatchedStaff);
  const sortedAllWard = sortStaff(
    activeWardStaff.length > 0 ? activeWardStaff : fieldStaff.filter((s) => s.isActive),
  );

  const [showAllWard, setShowAllWard] = useState(sortedMatched.length === 0);
  const candidatePool = showAllWard ? sortedAllWard : sortedMatched;
  const recommendedId = sortedMatched[0]?.id ?? sortedAllWard[0]?.id ?? "";

  const [subId, setSubId] = useState(() => {
    if (issue.assignedToId) {
      const curr = fieldStaff.find((s) => s.empId === issue.assignedToId && s.isActive);
      if (curr) return curr.id;
    }
    return recommendedId;
  });
  const [priority, setPriority] = useState<IssuePriority>(issue.priority ?? "normal");
  const [deadline, setDeadline] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [instructions, setInstructions] = useState(issue.dispatchNotes ?? "");
  const [saving, setSaving] = useState(false);

  const catCfg = CATEGORY_CONFIG[issue.category];
  const sevCfg = SEVERITY_CONFIG[issue.severity];

  const handleAssign = async () => {
    if (!subId) return;
    const sub = fieldStaff.find((s) => s.id === subId);
    if (!sub) return;
    setSaving(true);
    const record = assignIssue(issue.id, sub, deadline, priority, authorityStamp, instructions);
    if (record) {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const fullLink = `${origin}${record.magicLink}`;
      const dispatchMessage = buildDispatchMessage(record, fullLink);
      const smsRes = await sendSmsViaApi(sub.mobile, dispatchMessage);
      updateDispatchDelivery(record.id, smsRes.simulated, dispatchMessage);
    }
    setSaving(false);
    onClose();
  };

  const PRIORITY_OPTS: { key: IssuePriority; label: string; color: string; bg: string; icon: React.ReactNode }[] = [
    { key: "normal",       label: "Normal",       color: "#64748b", bg: "#f1f5f9", icon: null },
    { key: "urgent",       label: "Urgent",       color: "#d97706", bg: "#fef3c7", icon: <TrendingUp size={12}/> },
    { key: "critical_sla", label: "Critical SLA", color: "#dc2626", bg: "#fee2e2", icon: <Flame size={12}/> },
  ];

  return (
    <motion.div className="fixed inset-0 z-[700] flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col z-10"
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-amber-700 to-amber-800 text-white flex-shrink-0">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base">Assign &amp; Dispatch SMS</p>
            <p className="text-xs text-amber-200 mt-0.5 font-mono">{issue.ticketId} · {targetDepts.join(" / ")}</p>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Issue summary card */}
          <div className="mx-4 mt-4 bg-slate-50 rounded-2xl p-4 border border-slate-200">
            <div className="flex gap-2 flex-wrap mb-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ color: catCfg.color, background: catCfg.bg }}>{catCfg.label}</span>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>{sevCfg.label}</span>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                {targetDepts[0]}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 leading-snug">{issue.title}</p>
            <p className="text-xs text-slate-500 mt-1">📍 {issue.landmark} · {issueWard}</p>
            {issue.assignedTo && (
              <p className="text-xs text-blue-600 font-medium mt-1">Currently: {issue.assignedTo}</p>
            )}
          </div>

          <div className="p-4 space-y-5">
            {/* Smart Officer selection */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck size={13} className="text-amber-600" />
                  {showAllWard ? "All Active Ward Staff" : `Matched: ${targetDepts.join(" / ")}`}
                </label>
                <button
                  type="button"
                  onClick={() => setShowAllWard((v) => !v)}
                  className="text-[11px] font-bold text-amber-700 hover:text-amber-900 underline"
                >
                  {showAllWard
                    ? `Filter to ${targetDepts[0]} (${sortedMatched.length})`
                    : `Show All Ward Staff (${sortedAllWard.length})`}
                </button>
              </div>

              {candidatePool.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    No active field workers enrolled for {issueWard} in {targetDepts.join(" / ")}.
                  </p>
                  <div className="flex gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllWard(true)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      Show All Staff
                    </button>
                    <button
                      type="button"
                      onClick={() => { onClose(); onOpenStaffManager(); }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      + Enroll Field Officer
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {candidatePool.map((sub) => {
                    const load = getStaffActiveCount(sub.empId);
                    const rating = getStaffRating(sub);
                    const isRecommended = sub.id === recommendedId;
                    const isAvailable = load <= 1;
                    const deptMatch = targetDepts.includes(sub.department);

                    return (
                      <button key={sub.id} type="button" onClick={() => setSubId(sub.id)}
                        className={`w-full flex items-start gap-3 px-3.5 py-3 rounded-xl border-2 transition-all text-left ${
                          subId === sub.id
                            ? "border-amber-500 bg-amber-50 shadow-sm"
                            : isRecommended
                            ? "border-emerald-300 bg-emerald-50/30 hover:border-amber-300"
                            : "border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/40"
                        }`}>
                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0 mt-0.5">
                          {sub.avatar}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-slate-900">{sub.name}</p>
                            {isRecommended && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">
                                <Sparkles size={9} /> Recommended
                              </span>
                            )}
                            {!deptMatch && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                                {sub.department}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{sub.designation}</p>
                          <div className="flex items-center gap-2 flex-wrap text-[11px]">
                            <span className="font-mono text-slate-500">{sub.empId}</span>
                            <span className="font-mono text-slate-500">📱 {maskMobile(sub.mobile)}</span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                              <Star size={10} className="fill-amber-400 text-amber-500" /> {rating.toFixed(1)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                            isAvailable
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}>
                            {isAvailable ? "Available" : "Busy"}
                          </span>
                          <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                            {load} active
                          </span>
                          {subId === sub.id && (
                            <CheckCircle2 size={15} className="text-amber-600" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">Priority Level</label>
              <div className="grid grid-cols-3 gap-2">
                {PRIORITY_OPTS.map((opt) => (
                  <button key={opt.key} type="button" onClick={() => setPriority(opt.key)}
                    className="flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 transition-all"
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
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Target Deadline</label>
              <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)}
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-sm focus:outline-none focus:border-amber-400 transition-colors" />
            </div>

            {/* Instructions for SMS dispatch */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Field Instructions (Sent via SMS Magic Link)
              </label>
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={2}
                placeholder="e.g., Inspect site, install safety cones, and upload geo-tagged completion photo…"
                className="w-full px-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:border-amber-400 resize-none transition-colors"
              />
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 flex gap-3 flex-shrink-0">
          <button onClick={onClose} className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
            Cancel
          </button>
          <button onClick={handleAssign} disabled={!subId || saving}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm">
            {saving ? <><Loader2 size={15} className="animate-spin" /> Dispatching SMS…</> : <><Zap size={15} /> Assign &amp; Dispatch SMS</>}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Proof Review Modal ────────────────────────────────────────────────────────
function ProofReview({ issue, onClose, authorityStamp }: {
  issue: MapPinType; onClose: () => void; authorityStamp: OfficerStamp;
}) {
  const { approveProof, rejectProof } = useIssues();
  const [rejectNote, setRejectNote] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [acting, setActing]         = useState(false);

  const catCfg  = CATEGORY_CONFIG[issue.category];
  const sevCfg  = SEVERITY_CONFIG[issue.severity];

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
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: catCfg.color, background: catCfg.bg }}>{catCfg.label}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>{sevCfg.label}</span>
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

          {/* Field notes */}
          {issue.fieldNotes && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
              <p className="text-xs font-bold text-blue-800 mb-1 uppercase tracking-wide">Field Officer Notes</p>
              <p className="text-sm text-blue-700 leading-relaxed">{issue.fieldNotes}</p>
            </div>
          )}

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

          {/* Decision */}
          {!showReject ? (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button onClick={handleApprove} disabled={acting}
                className="flex flex-col items-center gap-2 py-4 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors shadow-sm">
                {acting ? <Loader2 size={20} className="animate-spin" /> : <ThumbsUp size={20} />}
                <div className="text-center">
                  <p className="text-sm font-bold">Approve</p>
                  <p className="text-xs text-emerald-200">Mark Resolved</p>
                </div>
              </button>
              <button onClick={() => setShowReject(true)}
                className="flex flex-col items-center gap-2 py-4 bg-white border-2 border-red-300 text-red-700 rounded-xl font-semibold hover:bg-red-50 transition-colors">
                <RefreshCw size={20} />
                <div className="text-center">
                  <p className="text-sm font-bold">Reject</p>
                  <p className="text-xs text-red-400">Send Back</p>
                </div>
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={4}
                placeholder="Describe what needs to be corrected and why the submitted proof is insufficient…"
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:border-red-400 resize-none transition-colors" />
              <div className="flex gap-2">
                <button onClick={() => setShowReject(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors">
                  ← Back
                </button>
                <button onClick={handleReject} disabled={acting || !rejectNote.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 disabled:opacity-40 transition-colors">
                  {acting ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  Reject & Send Back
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
function IssueRow({ issue, onAssign, onReview, onFocus, simOffset = 0, inJurisdiction = true }: {
  issue: MapPinType;
  onAssign: (i: MapPinType) => void;
  onReview: (i: MapPinType) => void;
  onFocus:  (i: MapPinType) => void;
  simOffset?: number;
  inJurisdiction?: boolean;
}) {
  const [showAudit, setShowAudit] = useState(false);
  const catCfg  = CATEGORY_CONFIG[issue.category];
  const sevCfg  = SEVERITY_CONFIG[issue.severity];
  const statCfg = STATUS_CONFIG[issue.status];
  const needsAssign = issue.status === "submitted";
  const needsReview = issue.status === "proof_uploaded";
  const isReopened  = issue.status === "reopened";
  const canReassign = issue.status === "assigned" || issue.status === "work_in_progress";
  const historyList = issue.history ?? [];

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

      <div className="p-4">
        {/* Top row: badges + SLA */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ color: catCfg.color, background: catCfg.bg }}>
              {catCfg.label}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ color: sevCfg.color, background: sevCfg.bg }}>
              {sevCfg.label}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ color: statCfg.color, background: statCfg.bg }}>
              {statCfg.label}
            </span>
          </div>
          <SlaCountdown issue={issue} simOffset={simOffset} compact />
        </div>

        {/* Title + meta */}
        <p className="text-sm font-bold text-slate-900 leading-snug mb-1">{issue.title}</p>
        <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
          <span>📍 {issue.landmark}</span>
          <span className="font-mono text-slate-400">{issue.ticketId}</span>
        </div>

        {/* Assigned officer chip + authority-set deadline */}
        {issue.assignedTo && (
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">
              {issue.assignedTo[0]}
            </div>
            <span className="text-xs font-semibold text-blue-700">{issue.assignedTo}</span>
            <span className="text-xs text-slate-400 font-mono">{issue.assignedToId}</span>
          </div>
        )}
        {issue.deadline && issue.status !== "resolved" && (
          <p className="text-xs text-slate-500 mb-3 flex items-center gap-1">
            <Clock size={11} className="text-slate-400" />
            Due: <strong className="text-slate-800">{issue.deadline}</strong>
          </p>
        )}

        {/* Confirmations */}
        {issue.confirmations > 0 && (
          <p className="text-xs text-slate-500 mb-3">👥 {issue.confirmations} community confirmations</p>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={() => onFocus(issue)}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <MapIcon size={12} /> Map
          </button>
          {inJurisdiction ? (
            <>
              {needsAssign && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold hover:bg-amber-700 transition-colors shadow-sm">
                  <Users size={12} /> Assign
                </button>
              )}
              {needsReview && (
                <button onClick={() => onReview(issue)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors shadow-sm">
                  <CheckCircle2 size={12} /> Review Proof
                </button>
              )}
              {canReassign && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-600 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition-colors">
                  <RefreshCw size={12} /> Reassign
                </button>
              )}
              {isReopened && (
                <button onClick={() => onAssign(issue)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-orange-600 text-white rounded-lg text-xs font-bold hover:bg-orange-700 transition-colors shadow-sm">
                  <RefreshCw size={12} /> Redispatch
                </button>
              )}
            </>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
              🔒 Out of Jurisdiction ({issue.wardName ?? "Other Ward"})
            </span>
          )}

          {historyList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAudit((v) => !v)}
              className="ml-auto px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Audit Trail ({historyList.length}) {showAudit ? "▲" : "▼"}
            </button>
          )}
          {issue.dispatchLink && (
            <>
              <Link
                href={issue.dispatchLink}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition-colors"
                title="Preview Subordinate Mobile Magic-Link Task Card"
              >
                <Smartphone size={11} /> Preview Field Task <ExternalLink size={10} />
              </Link>
              {issue.assignedToMobile && (
                <a
                  href={`https://wa.me/91${issue.assignedToMobile.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(
                    buildDispatchMessage(
                      {
                        ticketId: issue.ticketId,
                        category: issue.category,
                        landmark: issue.landmark,
                        wardName: issue.wardName ?? "Ward 24 • Kuvempunagar",
                        deadline: issue.deadline ?? "",
                        instructions: issue.dispatchNotes,
                      },
                      `${typeof window !== "undefined" ? window.location.origin : ""}${issue.dispatchLink}`,
                    ),
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                  title="Send Task Link via WhatsApp"
                >
                  WhatsApp <ExternalLink size={10} />
                </a>
              )}
            </>
          )}
        </div>

        {/* Stamped Resolution / Assignment Summary */}
        {(issue.resolvedBy || issue.assignedBy) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            {issue.assignedBy && (
              <span>
                Dispatched by <strong>{issue.assignedBy}</strong>
                {issue.assignedById && <span className="font-mono text-slate-500"> [{issue.assignedById}]</span>}
              </span>
            )}
            {issue.resolvedBy && (
              <span>
                · Approved &amp; Closed by <strong>{issue.resolvedBy}</strong>
                {issue.resolvedById && <span className="font-mono text-emerald-700"> [{issue.resolvedById}]</span>}
              </span>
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
  const { issues, fieldStaff, getStaffActiveCount, latestDispatch, clearLatestDispatch } = useIssues();
  const { forCitizen, markRead } = useNotifications();
  const router = useRouter();
  const authorityNotifs = forCitizen("authority").filter((n) => !n.read);

  const [view,         setView]         = useState<"triage" | "map" | "staff">("triage");
  const [filterStatus, setFilterStatus] = useState("all");
  const [jurisdictionScope, setJurisdictionScope] = useState<"mine" | "all">("mine");
  const [assignTarget, setAssignTarget] = useState<MapPinType | null>(null);
  const [reviewTarget, setReviewTarget] = useState<MapPinType | null>(null);
  const [flyTarget,    setFlyTarget]    = useState<{ lat: number; lng: number; zoom: number } | null>(null);
  const [simOffset,    setSimOffset]    = useState(0);

  const authorityStamp: OfficerStamp = {
    name: user?.name ?? "Ward Supervisor",
    empId: user?.empId,
    designation: user?.designation,
  };

  const authorizedWards = user?.assignedWards?.length
    ? user.assignedWards
    : user?.wardName
    ? [user.wardName]
    : [];

  const isInJurisdiction = (issue: MapPinType) =>
    authorizedWards.length === 0 || authorizedWards.includes(issue.wardName ?? issue.ward ?? "");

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
    { label: "Unassigned",    count: unassigned,     key: "submitted",      color: "#dc2626", activeCls: "bg-red-50 border-red-400 text-red-700",     icon: <AlertTriangle size={16} className="text-red-500" /> },
    { label: "SLA At-Risk",   count: atRisk,         key: "at_risk",        color: "#d97706", activeCls: "bg-amber-50 border-amber-400 text-amber-700",icon: <Clock size={16} className="text-amber-500" /> },
    { label: "Proof Review",  count: pendingReview,  key: "proof_uploaded", color: "#2563eb", activeCls: "bg-blue-50 border-blue-400 text-blue-700",   icon: <CheckCircle2 size={16} className="text-blue-500" /> },
    { label: "Resolved %",    count: resolutionRate, key: "resolved",       color: "#059669", activeCls: "bg-emerald-50 border-emerald-400 text-emerald-700", icon: <TrendingUp size={16} className="text-emerald-500" />, suffix: "%" },
  ];

  // ── Filtered + sorted issue list ──────────────────────────────────────────
  const displayIssues = scopedIssues
    .filter(i => {
      if (filterStatus === "all")           return true;
      if (filterStatus === "submitted")     return i.status === "submitted";
      if (filterStatus === "at_risk")       return (() => { const s = getSlaInfo(i, simOffset); return !!s && (s.status === "at_risk" || s.status === "breached"); })();
      if (filterStatus === "proof_uploaded")return i.status === "proof_uploaded";
      if (filterStatus === "resolved")      return i.status === "resolved";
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
    <div className="flex flex-col overflow-hidden bg-slate-50" style={{ height: "100dvh" }}>
      {/* ── Header ── */}
      <header
        className="bg-gradient-to-r from-amber-900 to-amber-800 text-white px-4 sm:px-6 flex items-center gap-3 shadow-lg flex-shrink-0"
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
        <div className="flex items-center gap-2 bg-white/[0.1] border border-white/20 rounded-xl px-3 py-1.5 ml-1 min-w-0">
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
              🔒 Jurisdiction Lock: {user?.wardName}{user?.department ? ` · ${user.department}` : ""}
            </p>
          </div>
        </div>

        <div className="flex-1" />

        {/* View toggle */}
        <div className="flex items-center gap-1 bg-black/20 rounded-xl p-1">
          <button onClick={() => setView("triage")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === "triage" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <LayoutList size={13} /> Triage
          </button>
          <button onClick={() => setView("staff")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === "staff" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <Users size={13} /> Field Staff
          </button>
          <button onClick={() => setView("map")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === "map" ? "bg-white/20 text-white" : "text-amber-200 hover:text-white"}`}>
            <MapIcon size={13} /> Map
          </button>
        </div>

        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-amber-600 flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ring-amber-400/40">
          {user?.initials ?? "AU"}
        </div>

        <button onClick={handleLogout}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold flex-shrink-0">
          <LogOut size={14} /><span className="hidden sm:block">Logout</span>
        </button>
      </header>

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
              Review Proof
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
          <div className="flex-shrink-0 grid grid-cols-4 gap-2 p-3 bg-white border-b border-slate-200">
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
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wide flex-shrink-0">Ward Staff</span>
            {fieldStaff
              .filter((sub) => authorizedWards.length === 0 || authorizedWards.includes(sub.wardName))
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
              Manage Staff →
            </button>
          </div>

          {/* ── Issue list ── */}
          <div className="flex-1 overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-2.5 sticky top-0 bg-slate-50/95 backdrop-blur-sm border-b border-slate-100 z-10 gap-2 flex-wrap">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                {displayIssues.length} issues
                {filterStatus !== "all" && (
                  <span className="ml-2 text-amber-600 normal-case font-semibold">— filtered</span>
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
                    🔒 My Jurisdiction
                  </button>
                  <button
                    type="button"
                    onClick={() => setJurisdictionScope("all")}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      jurisdictionScope === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    All Wards (Read-Only Outside)
                  </button>
                </div>
                {filterStatus !== "all" && (
                  <button onClick={() => setFilterStatus("all")}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1">
                    <X size={11} /> Clear
                  </button>
                )}
              </div>
            </div>

            {displayIssues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400 space-y-3">
                <CheckCircle2 size={48} className="opacity-20" />
                <p className="text-sm font-semibold">All clear for this filter</p>
                <button onClick={() => setFilterStatus("all")} className="text-xs text-amber-600 font-semibold hover:underline">
                  Show all issues
                </button>
              </div>
            ) : (
              <div className="p-3 space-y-2.5">
                {displayIssues.map(issue => (
                  <IssueRow key={issue.id} issue={issue} simOffset={simOffset}
                    inJurisdiction={isInJurisdiction(issue)}
                    onAssign={i => setAssignTarget(i)}
                    onReview={i => setReviewTarget(i)}
                    onFocus={i => { setFlyTarget({ lat: i.lat, lng: i.lng, zoom: 16 }); setView("map"); }} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : view === "staff" ? (
        <FieldStaffPanel
          authorityWardId={user?.wardId ?? "mys_03"}
          authorityWardName={user?.wardName ?? "Ward 24 • Kuvempunagar"}
          assignedWards={authorizedWards}
        />
      ) : (
        /* ── Map view ── */
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-shrink-0 bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-900">
              Ward Overview Map — <span className="font-black tabular-nums">{issues.length}</span> total issues
            </p>
            <button onClick={() => setView("triage")}
              className="flex items-center gap-1 text-xs text-amber-700 font-semibold hover:text-amber-900 transition-colors">
              <ArrowLeft size={12} /> Back to Triage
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
    </div>
  );
}
