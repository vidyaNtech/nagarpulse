"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import {
  ThumbsUp, Clock, AlertTriangle, Car, Zap, Trash2,
  Droplets, Building2, Eye, MapPin as MapPinIcon, RotateCcw,
  TrendingUp, Flame,
} from "lucide-react";
import { MapPin as MapPinType, IssueCategory } from "@/lib/mockData";
import { STATUS_CONFIG, CATEGORY_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { MapFilters, isFilterDirty, clearIssueFiltersKeepingCity } from "@/lib/issueFilters";
import { useIssues } from "@/lib/issueStore";
import { useSession } from "@/lib/session";
import { useLanguage } from "@/lib/languageStore";
import { isIssueOwnedByUser } from "@/lib/civicScore";
import SlaCountdown from "@/components/SlaCountdown";

interface Props {
  issues: MapPinType[];
  totalCount?: number;
  selectedIssueId?: string | null;
  filters: MapFilters;
  simOffset?: number;
  onFiltersChange: (f: MapFilters) => void;
  onConfirm: (id: string) => void;
  onViewResolved: (issue: MapPinType) => void;
  onPinFocus: (issue: MapPinType) => void;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3.6e6);
  if (h < 1) return `${Math.max(0, Math.floor(diff / 60000))}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Confirmation heat ramp: slate → amber (≥5) → red (≥10)
function confirmHeat(count: number): { color: string; bg: string } {
  if (count >= 10) return { color: "#dc2626", bg: "#fee2e2" };
  if (count >= 5)  return { color: "#d97706", bg: "#fef3c7" };
  return             { color: "#475569", bg: "#f1f5f9" };
}

function CategoryIconEl({ cat }: { cat: IssueCategory }) {
  const icons: Record<IssueCategory, React.ReactNode> = {
    pothole:     <AlertTriangle size={12} />,
    traffic:     <Car          size={12} />,
    streetlight: <Zap          size={12} />,
    waste:       <Trash2       size={12} />,
    drainage:    <Droplets     size={12} />,
    flyover:     <Building2    size={12} />,
  };
  return <>{icons[cat]}</>;
}

const PRIORITY_BADGE: Record<string, { label: string; cls: string }> = {
  critical_sla: { label: "Critical SLA", cls: "bg-red-100 text-red-700 border-red-300" },
  urgent:       { label: "Urgent",       cls: "bg-amber-100 text-amber-700 border-amber-300" },
  normal:       { label: "",             cls: "" },
};

export default function CommunityFeed({
  issues,
  totalCount,
  selectedIssueId,
  filters,
  simOffset = 0,
  onFiltersChange,
  onConfirm,
  onViewResolved,
  onPinFocus,
}: Props) {
  const { user } = useSession();
  const { t, catLabel, statusLabel, sevLabel, prioLabel } = useLanguage();
  const { lastSubmittedIssueId, getUserConfirmedIds } = useIssues();
  const currentUserPhone = user?.mobile;
  const currentUserId = user?.mobile ? `cit_${user.mobile}` : undefined;
  const confirmed = new Set(getUserConfirmedIds(currentUserPhone));
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (!selectedIssueId) return;
    const el = cardRefs.current.get(selectedIssueId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selectedIssueId]);

  const handleConfirm = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirmed.has(id)) return;
    onConfirm(id);
  };

  // Single source of truth: `issues` is already filtered identically to the map.
  // Sort newly submitted item first, then reopened, severity, and confirmations.
  const sorted = useMemo(() => {
    return [...issues].sort((a, b) => {
      if (lastSubmittedIssueId) {
        if (a.id === lastSubmittedIssueId && b.id !== lastSubmittedIssueId) return -1;
        if (b.id === lastSubmittedIssueId && a.id !== lastSubmittedIssueId) return 1;
      }
      if (a.status === "reopened" && b.status !== "reopened") return -1;
      if (b.status === "reopened" && a.status !== "reopened") return 1;
      const sevOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      const sevDiff = sevOrder[a.severity] - sevOrder[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return b.confirmations - a.confirmations;
    });
  }, [issues, lastSubmittedIssueId]);

  const isDirty = isFilterDirty(filters);
  const overallCount = totalCount ?? issues.length;

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {t.activeIssues}
        </p>
        <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded-full border border-emerald-200 tabular-nums">
          {sorted.length} / {overallCount} {t.reports}
        </span>
      </div>

      {sorted.length === 0 && (
        <div className="text-center py-8 space-y-3">
          <p className="text-sm text-slate-400">{t.noIssuesFound}</p>
          {isDirty && (
            <button
              type="button"
              onClick={() => onFiltersChange(clearIssueFiltersKeepingCity(filters))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition-colors"
            >
              <RotateCcw size={12} /> {t.resetFilters}
            </button>
          )}
        </div>
      )}

      {sorted.map((issue, idx) => {
        const statusCfg      = STATUS_CONFIG[issue.status];
        const catCfg         = CATEGORY_CONFIG[issue.category];
        const severityCfg    = SEVERITY_CONFIG[issue.severity];
        const isOwn          = isIssueOwnedByUser(issue, currentUserPhone, currentUserId);
        const hasConfirmed   = confirmed.has(issue.id);
        const confirmHeatCls = confirmHeat(issue.confirmations);
        const priorityBadge  = PRIORITY_BADGE[issue.priority ?? "normal"];
        const isReopened     = issue.status === "reopened";
        const isSelected     = selectedIssueId === issue.id;

        return (
          <motion.div
            key={issue.id}
            ref={(el) => {
              if (el) cardRefs.current.set(issue.id, el);
              else cardRefs.current.delete(issue.id);
            }}
            onClick={() => onPinFocus(issue)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(idx * 0.03, 0.25) }}
            className={`cursor-pointer bg-white border rounded-xl p-3 hover:shadow-sm transition-all ${
              isSelected
                ? "border-emerald-500 ring-2 ring-emerald-400/50 bg-emerald-50/30 shadow-md"
                : isReopened
                ? "border-orange-300 bg-orange-50/30"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{ color: catCfg.color, background: catCfg.bg }}
                >
                  <CategoryIconEl cat={issue.category} />
                  {catLabel(issue.category)}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-bold"
                  style={{ color: severityCfg.color, background: severityCfg.bg }}
                >
                  {sevLabel(issue.severity)}
                </span>
                {/* Priority escalation badge */}
                {priorityBadge.label && (
                  <span className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold border ${priorityBadge.cls}`}>
                    <Flame size={9} /> {prioLabel(issue.priority ?? "normal")}
                  </span>
                )}
                {/* Reopened badge */}
                {isReopened && (
                  <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-300">
                    ↩ {statusLabel("reopened")}
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-400 flex items-center gap-1 flex-shrink-0">
                <Clock size={10} /> {timeAgo(issue.reportedAt)}
              </span>
            </div>

            {/* Title */}
            <p className="text-sm font-semibold text-slate-900 mb-1 leading-snug">{issue.title}</p>

            {/* Root cause + landmark */}
            <div className="flex flex-wrap gap-2 text-xs text-slate-500 mb-2">
              <span className="bg-slate-100 px-2 py-0.5 rounded-md">{issue.rootCause}</span>
              <span>📍 {issue.landmark}</span>
            </div>

            {/* SLA countdown */}
            <div className="mb-2">
              <SlaCountdown issue={issue} simOffset={simOffset} compact />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-slate-400">{issue.ticketId}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{ color: statusCfg.color, background: statusCfg.bg }}
                >
                  {statusLabel(issue.status)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPinFocus(issue);
                  }}
                  className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-colors ${
                    isSelected
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
                  }`}
                  title={t.showOnMap}
                >
                  <MapPinIcon size={12} />
                </button>

                {issue.status === "resolved" || issue.status === "pending_approval" || issue.status === "proof_uploaded" ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewResolved(issue);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-100 transition-colors"
                  >
                    <Eye size={11} /> {isOwn && issue.status === "pending_approval" ? t.verifyAndClose : t.viewProof}
                  </button>
                ) : isOwn ? (
                  <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-semibold">
                    {t.yourReport} · {issue.confirmations} 👍
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => handleConfirm(e, issue.id)}
                    disabled={hasConfirmed}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border ${
                      hasConfirmed
                        ? "bg-emerald-50 border-emerald-200 text-emerald-600 cursor-default"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <ThumbsUp size={11} className={hasConfirmed ? "fill-emerald-500 text-emerald-500" : ""} />
                    <span className="tabular-nums">
                      {hasConfirmed ? t.confirmed : "+1"}
                    </span>
                    {/* Confirmation heat badge */}
                    <span
                      className="ml-0.5 px-1.5 py-0 rounded-full text-xs font-black tabular-nums"
                      style={{ background: confirmHeatCls.bg, color: confirmHeatCls.color }}
                    >
                      {issue.confirmations}
                    </span>
                    {/* Escalation arrow when count crosses a heat threshold */}
                    {(issue.confirmations >= 5 || issue.confirmations >= 10) && (
                      <TrendingUp size={10} className="text-amber-500" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
