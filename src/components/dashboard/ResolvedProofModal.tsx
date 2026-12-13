"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, CheckCircle2, AlertTriangle, Users, Calendar, Clock,
  ChevronLeft, ChevronRight, RefreshCw, ThumbsUp, History,
  Columns, SplitSquareHorizontal,
} from "lucide-react";
import { MapPin as MapPinType } from "@/lib/mockData";
import { CATEGORY_CONFIG, SEVERITY_CONFIG, STATUS_CONFIG } from "@/lib/categoryConfig";
import GeoVerifyBadge from "@/components/GeoVerifyBadge";

interface Props {
  issue: MapPinType;
  onClose: () => void;
  onVerify: (id: string, reopen: boolean) => void;
}

// ── Before / After comparison with drag-scrub + toggle modes ─────────────────
type CompareMode = "slider" | "side-by-side" | "toggle";

function BeforeAfterComparison({ before, after }: { before: string; after: string }) {
  const [mode, setMode] = useState<CompareMode>("slider");
  const [sliderPos, setSliderPos]   = useState(50);
  const [toggleSide, setToggleSide] = useState<"before" | "after">("after");
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging     = useRef(false);

  const updatePos = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSliderPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  // Keyboard accessibility for slider
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (mode !== "slider") return;
    if (e.key === "ArrowLeft")  setSliderPos((p) => Math.max(0,   p - 5));
    if (e.key === "ArrowRight") setSliderPos((p) => Math.min(100, p + 5));
  };

  return (
    <div className="space-y-2">
      {/* Mode switcher */}
      <div className="flex items-center gap-1 justify-end">
        {(["slider", "side-by-side", "toggle"] as CompareMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              mode === m
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            {m === "slider" ? "Scrub" : m === "side-by-side" ? "Side-by-Side" : "Toggle"}
          </button>
        ))}
      </div>

      {/* ── Slider mode ─────────────────────────────────────────────────── */}
      {mode === "slider" && (
        <div
          ref={containerRef}
          tabIndex={0}
          className="relative w-full h-56 select-none overflow-hidden rounded-xl border border-slate-200 cursor-col-resize outline-none focus:ring-2 focus:ring-emerald-500"
          onMouseDown={() => { dragging.current = true; }}
          onMouseMove={(e) => { if (dragging.current) updatePos(e.clientX); }}
          onMouseUp={() => { dragging.current = false; }}
          onMouseLeave={() => { dragging.current = false; }}
          onTouchMove={(e) => updatePos(e.touches[0].clientX)}
          onTouchEnd={() => { dragging.current = false; }}
          onKeyDown={onKeyDown}
          aria-label="Before and after comparison slider"
        >
          {/* After — full background */}
          <div className="absolute inset-0">
            <img src={after} alt="After repair" className="w-full h-full object-cover" />
            <span className="absolute top-2 right-2 bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              AFTER ✓
            </span>
          </div>
          {/* Before — clipped left side */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
          >
            <img src={before} alt="Before repair" className="w-full h-full object-cover" />
            <span className="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              BEFORE
            </span>
          </div>
          {/* Scrub handle */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-xl z-10 pointer-events-none"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white shadow-2xl border-2 border-slate-300 flex items-center justify-center">
              <ChevronLeft  size={10} className="text-slate-500 -mr-0.5" />
              <ChevronRight size={10} className="text-slate-500 -ml-0.5" />
            </div>
          </div>
          <p className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs px-2.5 py-0.5 rounded-full pointer-events-none">
            ← drag or ← → keys →
          </p>
        </div>
      )}

      {/* ── Side-by-side mode ────────────────────────────────────────────── */}
      {mode === "side-by-side" && (
        <div className="grid grid-cols-2 gap-2">
          {[
            { src: before, label: "BEFORE", cls: "bg-red-600"   },
            { src: after,  label: "AFTER ✓", cls: "bg-emerald-600" },
          ].map(({ src, label, cls }) => (
            <div key={label} className="relative rounded-xl overflow-hidden border border-slate-200 h-44">
              <img src={src} alt={label} className="w-full h-full object-cover" />
              <span className={`absolute top-2 left-2 ${cls} text-white text-xs font-bold px-2 py-0.5 rounded-full`}>
                {label}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ── Toggle mode ──────────────────────────────────────────────────── */}
      {mode === "toggle" && (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 h-56">
          <AnimatePresence mode="wait">
            <motion.img
              key={toggleSide}
              src={toggleSide === "before" ? before : after}
              alt={toggleSide}
              className="w-full h-full object-cover absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            />
          </AnimatePresence>
          <span className={`absolute top-2 left-2 text-white text-xs font-bold px-2 py-0.5 rounded-full ${toggleSide === "before" ? "bg-red-600" : "bg-emerald-600"}`}>
            {toggleSide === "before" ? "BEFORE" : "AFTER ✓"}
          </span>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            {(["before", "after"] as const).map((side) => (
              <button
                key={side}
                onClick={() => setToggleSide(side)}
                className={`px-3 py-1 rounded-full text-xs font-bold shadow transition-colors ${
                  toggleSide === side
                    ? side === "before" ? "bg-red-600 text-white" : "bg-emerald-600 text-white"
                    : "bg-white/80 text-slate-700"
                }`}
              >
                {side.charAt(0).toUpperCase() + side.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Audit History timeline ────────────────────────────────────────────────────
function AuditTimeline({ issue }: { issue: MapPinType }) {
  const history = issue.history ?? [];
  if (history.length === 0) return null;

  const roleColors: Record<string, string> = {
    citizen:    "bg-emerald-500",
    subordinate:"bg-blue-500",
    authority:  "bg-amber-500",
    System:     "bg-slate-400",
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
              {h.note && <p className="text-xs text-slate-500 mt-0.5 italic">"{h.note}"</p>}
              <p className="text-xs text-slate-400 mt-0.5">
                {h.by} · {new Date(h.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────────
export default function ResolvedProofModal({ issue, onClose, onVerify }: Props) {
  const [verifying, setVerifying] = useState(false);
  const [decision, setDecision]   = useState<"fixed" | "reopen" | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const catCfg = CATEGORY_CONFIG[issue.category];
  const sevCfg = SEVERITY_CONFIG[issue.severity];
  const hasAfter = !!issue.afterImage;

  const handleDecision = (reopen: boolean) => {
    setVerifying(true);
    setDecision(reopen ? "reopen" : "fixed");
    setTimeout(() => {
      setVerifying(false);
      onVerify(issue.id, reopen);
    }, 1500);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <motion.div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto z-10"
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-4 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                style={{ color: catCfg.color, background: catCfg.bg }}>
                {catCfg.label}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                style={{ color: sevCfg.color, background: sevCfg.bg }}>
                {sevCfg.label}
              </span>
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
          {/* Before/After comparison */}
          {hasAfter ? (
            <BeforeAfterComparison before={issue.beforeImage} after={issue.afterImage!} />
          ) : (
            <div className="relative rounded-xl overflow-hidden h-48 border border-slate-200">
              <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent flex items-end p-3">
                <span className="text-white text-xs font-semibold bg-red-600 px-2 py-1 rounded-full">
                  BEFORE — After photo pending upload
                </span>
              </div>
            </div>
          )}

          {/* Geo-fence badge */}
          {issue.proofGeoVerified !== undefined && issue.proofGeoDistanceM !== undefined && (
            <GeoVerifyBadge
              verified={issue.proofGeoVerified}
              distanceM={issue.proofGeoDistanceM}
            />
          )}

          {/* Field notes from officer */}
          {issue.fieldNotes && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5">
              <p className="text-xs font-bold text-blue-800 mb-1">Officer Field Notes</p>
              <p className="text-xs text-blue-700 leading-relaxed">{issue.fieldNotes}</p>
            </div>
          )}

          {/* Work execution summary */}
          <div className="bg-slate-50 rounded-xl p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Work Summary</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5">
                  <Users size={12} /> Workers
                </div>
                <p className="text-sm font-bold text-slate-900">{issue.assignedWorkers ?? "—"}</p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5">
                  <Calendar size={12} /> Approved
                </div>
                <p className="text-sm font-bold text-slate-900">{issue.approvalDate ?? "—"}</p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-slate-500 text-xs mb-0.5">
                  <Clock size={12} /> Completed
                </div>
                <p className="text-sm font-bold text-slate-900">{issue.completionDate ?? "Pending"}</p>
              </div>
            </div>
          </div>

          {/* 48h verification window notice */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-800">48-Hour Citizen Verification Window</p>
              <p className="text-xs text-amber-700 mt-0.5">
                Verify work is satisfactorily completed. Reopen if the fix is inadequate.
              </p>
            </div>
          </div>

          {/* Decision buttons */}
          <AnimatePresence mode="wait">
            {decision ? (
              <motion.div
                key="decided"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`flex items-center justify-center gap-2 py-4 rounded-xl ${
                  decision === "fixed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                {verifying ? (
                  <RefreshCw size={18} className="animate-spin" />
                ) : decision === "fixed" ? (
                  <CheckCircle2 size={18} className="text-emerald-600" />
                ) : (
                  <AlertTriangle size={18} className="text-amber-600" />
                )}
                <span className="font-semibold text-sm">
                  {verifying ? "Processing…" : decision === "fixed" ? "Ticket Closed — Thank you!" : "Ticket Reopened for Re-inspection"}
                </span>
              </motion.div>
            ) : (
              <motion.div key="actions" className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleDecision(false)}
                  className="flex flex-col items-center gap-1.5 py-3.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors shadow-sm"
                >
                  <ThumbsUp size={18} />
                  <span className="text-xs leading-tight text-center">
                    Yes, Properly Fixed
                    <br /><span className="text-emerald-200 text-xs">Close Ticket</span>
                  </span>
                </button>
                <button
                  onClick={() => handleDecision(true)}
                  className="flex flex-col items-center gap-1.5 py-3.5 bg-amber-50 border-2 border-amber-300 text-amber-800 rounded-xl font-semibold text-sm hover:bg-amber-100 transition-colors"
                >
                  <RefreshCw size={18} />
                  <span className="text-xs leading-tight text-center">
                    Issue Persists
                    <br /><span className="text-amber-600 text-xs">Reopen Ticket</span>
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Audit trail toggle */}
          {issue.history && issue.history.length > 0 && (
            <div>
              <button
                onClick={() => setShowHistory((h) => !h)}
                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 font-semibold transition-colors"
              >
                <History size={12} />
                {showHistory ? "Hide" : "Show"} Audit Trail ({issue.history.length} entries)
              </button>
              <AnimatePresence>
                {showHistory && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden mt-3"
                  >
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
