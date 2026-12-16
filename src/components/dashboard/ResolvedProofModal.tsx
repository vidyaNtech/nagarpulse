"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, CheckCircle2, AlertTriangle, Users, Calendar, Clock,
  ChevronLeft, ChevronRight, RefreshCw, ThumbsUp, History, Check, Lock, ShieldCheck,
  MessageSquare, Send, Flame, Trash2,
} from "lucide-react";
import { MapPin as MapPinType, STATUS_STAGES, IssueStatus } from "@/lib/mockData";
import { CATEGORY_CONFIG, SEVERITY_CONFIG, STATUS_CONFIG } from "@/lib/categoryConfig";
import { isIssueOwnedByUser, normalizeOwnerKey } from "@/lib/civicScore";
import { useLanguage } from "@/lib/languageStore";
import GeoVerifyBadge from "@/components/GeoVerifyBadge";
import CitizenAiEstimateCard from "@/components/CitizenAiEstimateCard";

interface Props {
  issue: MapPinType;
  onClose: () => void;
  onVerify: (id: string, reopen: boolean, rating?: number, feedback?: string) => void;
  onDelete?: (id: string) => void;
  onAddComment?: (id: string, text: string) => void;
  onConfirm?: (id: string) => void;
  hasConfirmed?: boolean;
  currentUserPhone?: string;
  currentUserId?: string;
  focusComment?: boolean;
}

type CompareMode = "slider" | "side-by-side" | "toggle";

function BeforeAfterComparison({ before, after }: { before: string; after: string }) {
  const [mode, setMode] = useState<CompareMode>("slider");
  const [sliderPos, setSliderPos] = useState(50);
  const [toggleSide, setToggleSide] = useState<"before" | "after">("after");
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const updatePos = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSliderPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (mode !== "slider") return;
    if (e.key === "ArrowLeft") setSliderPos((p) => Math.max(0, p - 5));
    if (e.key === "ArrowRight") setSliderPos((p) => Math.min(100, p + 5));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1 justify-end">
        {(["slider", "side-by-side", "toggle"] as CompareMode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              mode === m ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}>
            {m === "slider" ? "Scrub" : m === "side-by-side" ? "Side-by-Side" : "Toggle"}
          </button>
        ))}
      </div>

      {mode === "slider" && (
        <div ref={containerRef} tabIndex={0}
          className="relative w-full h-56 select-none overflow-hidden rounded-xl border border-slate-200 cursor-col-resize outline-none focus:ring-2 focus:ring-emerald-500"
          onMouseDown={() => { dragging.current = true; }}
          onMouseMove={(e) => { if (dragging.current) updatePos(e.clientX); }}
          onMouseUp={() => { dragging.current = false; }}
          onMouseLeave={() => { dragging.current = false; }}
          onTouchMove={(e) => updatePos(e.touches[0].clientX)}
          onTouchEnd={() => { dragging.current = false; }}
          onKeyDown={onKeyDown}>
          <div className="absolute inset-0">
            <img src={after} alt="After repair" className="w-full h-full object-cover" />
            <span className="absolute top-2 right-2 bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">AFTER</span>
          </div>
          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}>
            <img src={before} alt="Before repair" className="w-full h-full object-cover" />
            <span className="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">BEFORE</span>
          </div>
          <div className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-xl z-10 pointer-events-none" style={{ left: `${sliderPos}%` }}>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white shadow-2xl border-2 border-slate-300 flex items-center justify-center">
              <ChevronLeft size={10} className="text-slate-500 -mr-0.5" />
              <ChevronRight size={10} className="text-slate-500 -ml-0.5" />
            </div>
          </div>
          <p className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs px-2.5 py-0.5 rounded-full pointer-events-none">drag to compare</p>
        </div>
      )}

      {mode === "side-by-side" && (
        <div className="grid grid-cols-2 gap-2">
          {[{ src: before, label: "BEFORE", cls: "bg-red-600" }, { src: after, label: "AFTER", cls: "bg-emerald-600" }].map(({ src, label, cls }) => (
            <div key={label} className="relative rounded-xl overflow-hidden border border-slate-200 h-44">
              <img src={src} alt={label} className="w-full h-full object-cover" />
              <span className={`absolute top-2 left-2 ${cls} text-white text-xs font-bold px-2 py-0.5 rounded-full`}>{label}</span>
            </div>
          ))}
        </div>
      )}

      {mode === "toggle" && (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 h-56">
          <AnimatePresence mode="wait">
            <motion.img key={toggleSide} src={toggleSide === "before" ? before : after} alt={toggleSide}
              className="w-full h-full object-cover absolute inset-0"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          </AnimatePresence>
          <span className={`absolute top-2 left-2 text-white text-xs font-bold px-2 py-0.5 rounded-full ${toggleSide === "before" ? "bg-red-600" : "bg-emerald-600"}`}>
            {toggleSide === "before" ? "BEFORE" : "AFTER"}
          </span>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            {(["before", "after"] as const).map((side) => (
              <button key={side} onClick={() => setToggleSide(side)}
                className={`px-3 py-1 rounded-full text-xs font-bold shadow transition-colors ${
                  toggleSide === side
                    ? side === "before" ? "bg-red-600 text-white" : "bg-emerald-600 text-white"
                    : "bg-white/80 text-slate-700"
                }`}>
                {side.charAt(0).toUpperCase() + side.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AuditTimeline({ issue }: { issue: MapPinType }) {
  const history = issue.history ?? [];
  if (history.length === 0) return null;
  const roleColors: Record<string, string> = {
    citizen: "bg-emerald-500",
    subordinate: "bg-blue-500",
    authority: "bg-amber-500",
    System: "bg-slate-400",
  };
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
        <History size={12} /> Audit Trail
      </p>
      <div className="relative">
        <div className="absolute left-3 top-0 bottom-0 w-px bg-slate-200" />
        <div className="space-y-3 pl-8">
          {history.map((h, i) => (
            <div key={i} className="relative">
              <div className={`absolute -left-5 top-0.5 w-2.5 h-2.5 rounded-full ${roleColors[h.role] ?? "bg-slate-400"} ring-2 ring-white`} />
              <p className="text-xs font-semibold text-slate-800">{h.action}</p>
              {h.note && !h.note.startsWith("Claimed Expense:") && (
                <p className="text-xs text-slate-500 mt-0.5 italic">&quot;{h.note}&quot;</p>
              )}
              <p className="text-xs text-slate-400 mt-0.5">
                {h.by} &middot; {new Date(h.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function stageIndex(status: IssueStatus): number {
  const map: Partial<Record<IssueStatus, string>> = {
    under_inspection: "assigned",
    reopened: "work_in_progress",
  };
  const key = map[status] ?? status;
  const idx = STATUS_STAGES.findIndex((s) => s.key === key);
  return idx === -1 ? 0 : idx;
}

function StatusProgressTracker({ status }: { status: IssueStatus }) {
  const { t, statusLabel, stageLabel } = useLanguage();
  const current = stageIndex(status);
  const statusCfg = STATUS_CONFIG[status];
  const lockMsg =
    status === "proof_uploaded"
      ? t.nonOwnerNotice
      : status === "reopened"
      ? t.returnedForRework
      : t.tripleSignOffProgress;
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">
          {t.tripleSignOffProgress}
        </p>
        <span
          className="px-2.5 py-0.5 rounded-full text-xs font-bold"
          style={{ color: statusCfg.color, background: statusCfg.bg }}
        >
          {statusLabel(status)}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex items-start min-w-max">
          {STATUS_STAGES.map((stage, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <div key={stage.key} className="flex items-center">
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      done
                        ? "bg-emerald-500 border-emerald-500 text-white"
                        : active
                        ? "bg-white border-emerald-500 text-emerald-600"
                        : "bg-white border-slate-200 text-slate-400"
                    }`}
                  >
                    {done ? <Check size={11} strokeWidth={3} /> : <span>{i + 1}</span>}
                  </div>
                  <span
                    className={`text-center leading-tight max-w-[68px] ${
                      active ? "text-emerald-700 font-bold" : done ? "text-slate-600 font-medium" : "text-slate-400"
                    }`}
                    style={{ fontSize: "10px" }}
                  >
                    {stageLabel(stage.key)}
                  </span>
                </div>
                {i < STATUS_STAGES.length - 1 && (
                  <div className={`w-6 h-0.5 mb-5 mx-0.5 ${i < current ? "bg-emerald-500" : "bg-slate-200"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-start gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2.5">
        <Lock size={13} className="text-slate-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 leading-relaxed">{lockMsg}</p>
      </div>
    </div>
  );
}

export default function ResolvedProofModal({
  issue,
  onClose,
  onVerify,
  onDelete,
  onAddComment,
  onConfirm,
  hasConfirmed,
  currentUserPhone,
  currentUserId,
  focusComment = false,
}: Props) {
  const { t, catLabel, statusLabel, sevLabel } = useLanguage();
  const [verifying, setVerifying] = useState(false);
  const [decision, setDecision] = useState<"fixed" | "reopen" | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [commentText, setCommentText] = useState("");
  const commentsSectionRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focusComment) return;
    const timer = setTimeout(() => {
      commentsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      commentInputRef.current?.focus();
    }, 180);
    return () => clearTimeout(timer);
  }, [focusComment, issue.id]);

  const catCfg = CATEGORY_CONFIG[issue.category];
  const sevCfg = SEVERITY_CONFIG[issue.severity];
  const statusCfg = STATUS_CONFIG[issue.status];
  const hasAfter = !!issue.afterImage?.trim();
  const hasProofPhotos =
    (issue.status === "proof_uploaded" || issue.status === "pending_approval" || issue.status === "resolved") && hasAfter;
  const normalizedUserKey = normalizeOwnerKey(currentUserPhone, currentUserId);
  const isOwner = isIssueOwnedByUser(issue, normalizedUserKey || currentUserPhone, currentUserId);
  const alreadyVerified = issue.status === "resolved";
  // STRICT TRIPLE-SIGN-OFF: Only Stage 2 verified (`pending_approval`) + afterImage + original citizen unlocks Stage 3 closure
  const canVerifyAndRate = issue.status === "pending_approval" && hasAfter && isOwner && !alreadyVerified;
  const canDelete = isOwner && issue.status !== "resolved" && Boolean(onDelete);
  const starLabels = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

  const handleDecision = (reopen: boolean) => {
    if (!canVerifyAndRate) return;
    if (!reopen && rating === 0) return;
    setVerifying(true);
    setDecision(reopen ? "reopen" : "fixed");
    setTimeout(() => {
      setVerifying(false);
      onVerify(issue.id, reopen, reopen ? undefined : rating, feedback.trim() || undefined);
    }, 900);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[9000] flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto z-10"
        initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-4 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                style={{ color: catCfg.color, background: catCfg.bg }}>{catLabel(issue.category)}</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                style={{ color: sevCfg.color, background: sevCfg.bg }}>{sevLabel(issue.severity)}</span>
            </div>
            <h3 className="font-bold text-slate-900 text-base leading-tight pr-6">{issue.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">{issue.ticketId}</p>
          </div>
          <button onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors flex-shrink-0">
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Before/After comparison shown once afterImage exists */}
          {hasProofPhotos ? (
            issue.beforeImage ? (
              <BeforeAfterComparison before={issue.beforeImage} after={issue.afterImage!} />
            ) : (
              <div className="relative rounded-xl overflow-hidden h-48 border border-emerald-200">
                <img src={issue.afterImage!} alt="After repair" className="w-full h-full object-cover" />
                <span className="absolute top-2 right-2 bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                  AFTER
                </span>
              </div>
            )
          ) : (
            <div className="relative rounded-xl overflow-hidden h-44 border border-slate-200 bg-slate-100">
              {issue.beforeImage ? (
                <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  {t.noPhotoUploaded}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent flex items-end justify-between p-3">
                <span className="text-white text-xs font-semibold bg-slate-900/80 px-2.5 py-1 rounded-full">
                  {t.reportedPhoto}
                </span>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-bold"
                  style={{ color: statusCfg.color, background: statusCfg.bg }}
                >
                  {statusLabel(issue.status)}
                </span>
              </div>
            </div>
          )}

          {/* Progress tracker whenever ticket is not yet Closed/Resolved */}
          {issue.status !== "resolved" && <StatusProgressTracker status={issue.status} />}

          {/* Citizen AI Image & Severity Minimum Time-to-Resolve Estimate (internal municipal cost/crew/audit excluded) */}
          <CitizenAiEstimateCard
            image={issue.beforeImage}
            category={issue.category}
            severity={issue.severity}
            title={issue.title}
            description={issue.description}
            landmark={issue.landmark}
            extraTimeHours={issue.extraTimeHours}
            extraTimeLabel={issue.extraTimeLabel}
            delayReason={issue.delayReason}
            delayUpdatedBy={issue.delayUpdatedBy}
          />

          {(issue.assignedSubordinateName || issue.assignedTo) && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-blue-900 flex-wrap">
              <span>
                👷 <strong>{issue.assignedSubordinateName ?? issue.assignedTo}</strong>
                {(issue.assignedSubordinateId ?? issue.assignedToId) && (
                  <span className="font-mono text-blue-700 ml-1">
                    ({issue.assignedSubordinateId ?? issue.assignedToId})
                  </span>
                )}
              </span>
              <span className="font-semibold text-blue-700">
                {issue.assignedWard ?? issue.wardName ?? ""}
              </span>
            </div>
          )}

          {/* Strict Owner-Only Citizen Delete Option */}
          {canDelete && (
            <div className="bg-red-50/70 border border-red-200 rounded-xl p-3">
              {!confirmDelete ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-red-800 font-medium">
                    {t.withdrawPrompt}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors flex-shrink-0"
                  >
                    <Trash2 size={12} /> {t.deleteReport}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-red-900">
                    {t.confirmPermanentDelete}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete?.(issue.id);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                    >
                      {t.yesDelete}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Geo-fence badge */}
          {issue.proofGeoVerified !== undefined && issue.proofGeoDistanceM !== undefined && (
            <GeoVerifyBadge verified={issue.proofGeoVerified} distanceM={issue.proofGeoDistanceM} />
          )}

          {/* Field notes */}
          {issue.fieldNotes && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5">
              <p className="text-xs font-bold text-blue-800 mb-1">{t.officerFieldNotes}</p>
              <p className="text-xs text-blue-700 leading-relaxed">{issue.fieldNotes}</p>
            </div>
          )}

          {/* Work summary */}
          <div className="bg-slate-50 rounded-xl p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">{t.workSummary}</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5"><Users size={12} /> {t.wardSubordinatesTab}</div>
                <p className="text-sm font-bold text-slate-900 truncate">{issue.assignedSubordinateName ?? issue.assignedTo ?? t.pendingLabel}</p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5"><Calendar size={12} /> {t.approvedLabel}</div>
                <p className="text-sm font-bold text-slate-900">{issue.approvalDate ?? t.pendingLabel}</p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5"><Clock size={12} /> {t.completedLabel}</div>
                <p className="text-sm font-bold text-slate-900">{issue.completionDate ?? t.pendingLabel}</p>
              </div>
            </div>
          </div>

          {/* Read-only rating display if already verified & rated */}
          {alreadyVerified && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 space-y-1.5">
              <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-600" />
                {t.tripleSignOffComplete} {issue.citizenRating ?? 5}/5 ★
              </p>
              {issue.citizenFeedback && (
                <p className="text-xs text-emerald-800 italic">&quot;{issue.citizenFeedback}&quot;</p>
              )}
            </div>
          )}

          {/* Read-only notice for non-owners viewing Stage 2 verified ticket */}
          {issue.status === "pending_approval" && hasAfter && !isOwner && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-600">
              <Lock size={13} className="text-slate-400 flex-shrink-0" />
              <span>{t.nonOwnerNotice}</span>
            </div>
          )}

          {/* Rating + Close/Reopen — STRICTLY unlocked only when completed + photo proof + owner */}
          {canVerifyAndRate && (
            <>
              {!decision && (
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 space-y-3">
                  <p className="text-xs font-bold text-amber-900 uppercase tracking-wide">{t.rateWorkQuality}</p>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button"
                        onMouseEnter={() => setHovered(star)}
                        onMouseLeave={() => setHovered(0)}
                        onClick={() => setRating(star)}
                        className="text-2xl transition-transform hover:scale-110 active:scale-95"
                        aria-label={`${star} star`}>
                        <span className={(hovered || rating) >= star ? "text-amber-400" : "text-slate-300"}>&#9733;</span>
                      </button>
                    ))}
                    {(hovered || rating) > 0 && (
                      <span className="text-xs font-semibold text-amber-700 ml-1">{starLabels[hovered || rating]}</span>
                    )}
                  </div>
                  {rating > 0 && (
                    <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={2}
                      placeholder={t.feedbackPlaceholder}
                      className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none" />
                  )}
                  {rating === 0 && (
                    <p className="text-xs text-amber-700">{t.ratePrompt}</p>
                  )}
                </div>
              )}

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
                <AlertTriangle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-800">{t.verificationWindowTitle}</p>
                  <p className="text-xs text-amber-700 mt-0.5">{t.verificationWindowSub}</p>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {decision ? (
                  <motion.div key="decided" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                    className={`flex items-center justify-center gap-2 py-4 rounded-xl ${
                      decision === "fixed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                    }`}>
                    {verifying ? <RefreshCw size={18} className="animate-spin" />
                      : decision === "fixed" ? <CheckCircle2 size={18} className="text-emerald-600" />
                      : <AlertTriangle size={18} className="text-amber-600" />}
                    <span className="font-semibold text-sm">
                      {verifying ? "Processing..."
                        : decision === "fixed" ? "Ticket Closed - +40 Civic Points Earned!"
                        : "Ticket Reopened for Re-inspection"}
                    </span>
                  </motion.div>
                ) : (
                  <motion.div key="actions" className="grid grid-cols-2 gap-3">
                    <button onClick={() => handleDecision(false)} disabled={rating === 0}
                      className="flex flex-col items-center gap-1.5 py-3.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm">
                      <ThumbsUp size={18} />
                      <span className="text-xs leading-tight text-center">
                        {t.confirmFixClose}<br />
                        <span className="text-emerald-200 text-xs">(+40 {t.pts})</span>
                      </span>
                    </button>
                    <button onClick={() => handleDecision(true)}
                      className="flex flex-col items-center gap-1.5 py-3.5 bg-amber-50 border-2 border-amber-300 text-amber-800 rounded-xl font-semibold text-sm hover:bg-amber-100 transition-colors">
                      <RefreshCw size={18} />
                      <span className="text-xs leading-tight text-center">
                        {t.reopenWork}<br />
                        <span className="text-amber-600 text-xs">{t.sendBackRework}</span>
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* Community Hype + Citizen Comments (always accessible so neighbors can support & comment) */}
          <div
            ref={commentsSectionRef}
            className={`bg-slate-50 border rounded-xl p-3.5 space-y-3 transition-all ${
              focusComment ? "border-emerald-400 ring-2 ring-emerald-200" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <MessageSquare size={13} className="text-emerald-600" />
                <span>{t.communitySupportComments} ({(issue.comments ?? []).length})</span>
              </div>
              {onConfirm && (
                <button
                  type="button"
                  disabled={hasConfirmed}
                  onClick={() => onConfirm(issue.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                    hasConfirmed
                      ? "bg-amber-100 text-amber-800 cursor-default"
                      : "bg-amber-500 text-white hover:bg-amber-600 shadow-sm"
                  }`}
                >
                  <Flame size={12} />
                  {hasConfirmed ? `${t.hypedBtn} (${issue.confirmations})` : `${t.hypeReportBtn} (${issue.confirmations}) · +5 ${t.pts}`}
                </button>
              )}
            </div>

            {issue.description && (
              <p className="text-xs text-slate-600 leading-relaxed bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                {issue.description}
                <span className="block text-[11px] text-slate-400 mt-1">
                  {t.reportedByLabel} <strong className="text-slate-600">{issue.reportedBy}</strong> · 📍 {issue.landmark}
                </span>
              </p>
            )}

            {(issue.comments ?? []).length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                {(issue.comments ?? []).map((c) => (
                  <div key={c.id} className="bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{c.by}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(c.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">{c.text}</p>
                  </div>
                ))}
              </div>
            )}

            {onAddComment && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentText.trim()) return;
                  onAddComment(issue.id, commentText.trim());
                  setCommentText("");
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={commentInputRef}
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t.commentPlaceholder}
                  className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-colors flex-shrink-0"
                >
                  <Send size={12} /> {t.postCommentBtn}
                </button>
              </form>
            )}
          </div>

          {/* Audit trail */}
          {issue.history && issue.history.length > 0 && (
            <div>
              <button onClick={() => setShowHistory((h) => !h)}
                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 font-semibold transition-colors">
                <History size={12} />
                {showHistory ? t.hideAuditTrail : t.showAuditTrail} ({issue.history.length} {t.entries})
              </button>
              <AnimatePresence>
                {showHistory && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }} className="overflow-hidden mt-3">
                    <AuditTimeline issue={issue} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
