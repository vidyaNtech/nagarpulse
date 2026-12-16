"use client";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, Eye, Volume2, RotateCcw, Trash2, Sparkles } from "lucide-react";
import { MapPin as MapPinType, STATUS_STAGES, IssueStatus } from "@/lib/mockData";
import { STATUS_CONFIG, CATEGORY_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { MapFilters, isFilterDirty, clearIssueFiltersKeepingCity } from "@/lib/issueFilters";
import { speakStatus } from "@/lib/voiceUtils";
import { useLanguage } from "@/lib/languageStore";
import { useSession } from "@/lib/session";
import { isIssueOwnedByUser, normalizeOwnerKey } from "@/lib/civicScore";
import { computeCitizenResolutionEstimate } from "@/lib/aiAnalyzer";

interface Props {
  issues: MapPinType[];
  totalMyCount?: number;
  selectedIssueId?: string | null;
  filters?: MapFilters;
  onFiltersChange?: (f: MapFilters) => void;
  onViewResolved: (issue: MapPinType) => void;
  onPinFocus: (issue: MapPinType) => void;
  onDelete?: (id: string) => void;
}

// Map every IssueStatus onto a workflow stage cleanly
function StageIndex(status: IssueStatus): number {
  const map: Partial<Record<IssueStatus, string>> = {
    under_inspection: "assigned",
    reopened: "work_in_progress",
  };
  const stageKey = map[status] ?? status;
  const idx = STATUS_STAGES.findIndex((s) => s.key === stageKey);
  return idx === -1 ? 0 : idx;
}

function WorkflowStepper({ status }: { status: IssueStatus }) {
  const { stageLabel } = useLanguage();
  const current = StageIndex(status);
  const isReopened = status === "reopened";
  const activeCls = isReopened ? "border-orange-500 text-orange-600 shadow-md shadow-orange-100" : "border-emerald-500 text-emerald-600 shadow-md shadow-emerald-200";

  return (
    <div className="mt-3 overflow-x-auto pb-1">
      <div className="flex items-start gap-0 min-w-max">
        {STATUS_STAGES.map((stage, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <div key={stage.key} className="flex items-center">
              <div className="flex flex-col items-center gap-1">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                    done
                      ? "bg-emerald-500 border-emerald-500 text-white"
                      : active
                      ? `bg-white ${activeCls}`
                      : "bg-white border-slate-200 text-slate-400"
                  }`}
                >
                  {done ? <Check size={11} strokeWidth={3} /> : <span>{i + 1}</span>}
                </div>
                <span
                  className={`text-center text-xs font-medium leading-tight max-w-[64px] ${
                    active ? "text-emerald-700 font-semibold" : done ? "text-slate-600" : "text-slate-400"
                  }`}
                  style={{ fontSize: "9px" }}
                >
                  {stageLabel(stage.key)}
                </span>
              </div>
              {/* Connector */}
              {i < STATUS_STAGES.length - 1 && (
                <div
                  className={`w-8 h-0.5 mb-5 mx-0.5 transition-colors ${
                    i < current ? "bg-emerald-500" : "bg-slate-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyReports({
  issues,
  totalMyCount,
  selectedIssueId,
  filters,
  onFiltersChange,
  onViewResolved,
  onPinFocus,
  onDelete,
}: Props) {
  const { user } = useSession();
  const { lang, t, catLabel, statusLabel, sevLabel } = useLanguage();
  const ownerKey = normalizeOwnerKey(user?.mobile);
  const currentUserPhone = ownerKey || undefined;
  const currentUserId = ownerKey ? `cit_${ownerKey}` : undefined;
  const [expanded, setExpanded] = useState<string | null>(selectedIssueId ?? issues[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedIssueId && issues.some((i) => i.id === selectedIssueId)) {
      setExpanded(selectedIssueId);
    }
  }, [selectedIssueId, issues]);

  const isDirty = filters ? isFilterDirty(filters) : false;

  if (issues.length === 0) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-slate-400 text-sm">
          {totalMyCount && totalMyCount > 0
            ? t.noPersonalReportsMatch
            : t.noReportsYet}
        </p>
        {isDirty && filters && onFiltersChange ? (
          <button
            type="button"
            onClick={() => onFiltersChange(clearIssueFiltersKeepingCity(filters))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition-colors"
          >
            <RotateCcw size={12} /> {t.resetFilters}
          </button>
        ) : (
          <p className="text-xs text-slate-400 mt-1">
            {t.tapReportToStart}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {t.yourSubmissions} ({issues.length}{totalMyCount !== undefined && totalMyCount !== issues.length ? ` / ${totalMyCount}` : ""})
        </p>
        {isDirty && filters && onFiltersChange && (
          <button
            type="button"
            onClick={() => onFiltersChange(clearIssueFiltersKeepingCity(filters))}
            className="text-xs text-slate-500 hover:text-slate-700 font-semibold flex items-center gap-1"
          >
            <RotateCcw size={10} /> {t.reset}
          </button>
        )}
      </div>

      {issues.map((issue, idx) => {
        const isExpanded = expanded === issue.id;
        const isSelected = selectedIssueId === issue.id;
        const isReopenedCtx = issue.status === "reopened";
        const isOwner = isIssueOwnedByUser(issue, currentUserPhone, currentUserId);
        const catCfg = CATEGORY_CONFIG[issue.category];
        const statusCfg = STATUS_CONFIG[issue.status];
        const sevCfg = SEVERITY_CONFIG[issue.severity];

        return (
          <motion.div
            key={issue.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(idx * 0.06, 0.25) }}
            className={`bg-white border rounded-xl overflow-hidden transition-all ${
              isSelected
                ? "border-emerald-500 ring-2 ring-emerald-400/50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            {/* Card header — always visible */}
            <button
              className="w-full text-left p-3"
              onClick={() => setExpanded(isExpanded ? null : issue.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs font-mono text-slate-400">{issue.ticketId}</span>
                    <span
                      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                      style={{ color: catCfg.color, background: catCfg.bg }}
                    >
                      {catLabel(issue.category)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-snug truncate">
                    {issue.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">📍 {issue.landmark}</p>
                </div>
                <span
                  className="px-2 py-1 rounded-full text-xs font-bold flex-shrink-0"
                  style={{ color: statusCfg.color, background: statusCfg.bg }}
                >
                  {statusLabel(issue.status)}
                </span>
              </div>
            </button>

            {/* Expanded — workflow stepper */}
            {isExpanded && (
              <div className="px-3 pb-3 border-t border-slate-100 pt-2">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ color: sevCfg.color, background: sevCfg.bg }}
                  >
                    {sevLabel(issue.severity)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {issue.confirmations} {t.confirmationsCount}
                  </span>
                </div>

                <WorkflowStepper status={issue.status} />

                {(issue.assignedSubordinateName || issue.assignedTo) && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5 text-[11px] text-blue-900 flex-wrap">
                    <span>
                      👷 <strong>{issue.assignedSubordinateName ?? issue.assignedTo}</strong>
                      {(issue.assignedSubordinateId ?? issue.assignedToId) && (
                        <span className="font-mono text-blue-700 ml-1">
                          ({issue.assignedSubordinateId ?? issue.assignedToId})
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-blue-700 truncate">
                      {issue.assignedWard ?? issue.wardName ?? ""}
                    </span>
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-[11px] text-emerald-900 flex-wrap">
                  <span className="flex items-center gap-1 font-semibold">
                    <Sparkles size={11} className="text-emerald-600" />
                    {computeCitizenResolutionEstimate({
                      image: issue.beforeImage,
                      category: issue.category,
                      severity: issue.severity,
                      title: issue.title,
                      description: issue.description,
                      landmark: issue.landmark,
                      extraTimeHours: issue.extraTimeHours,
                      lang,
                    }).minTimeLabel}
                  </span>
                  {issue.extraTimeLabel && (
                    <span className="font-bold text-[10px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      ⏱ {issue.extraTimeLabel}
                    </span>
                  )}
                </div>

                {isReopenedCtx && (
                  <p className="mt-2 text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-2.5 py-1.5">
                    ↩ {t.returnedForRework}{issue.rejectionNote ? `: ${issue.rejectionNote}` : ""}
                  </p>
                )}

                <div className="mt-3 flex gap-2 flex-wrap">
                  {/* Speak status */}
                  <button
                    onClick={() => speakStatus(issue.title, statusLabel(issue.status), lang)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 bg-sky-50 text-sky-700 border border-sky-200 rounded-xl text-xs font-semibold hover:bg-sky-100 transition-colors"
                    title="Read status aloud"
                  >
                    <Volume2 size={13} />
                  </button>

                  {/* Show on map */}
                  <button
                    onClick={() => onPinFocus(issue)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors"
                  >
                    <Eye size={13} /> {t.mapBtn}
                  </button>

                  {/* Details / Triple Sign-Off Modal */}
                  <button
                    onClick={() => onViewResolved(issue)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      issue.status === "pending_approval"
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                    }`}
                  >
                    <Eye size={13} />
                    {issue.status === "pending_approval" ? t.verifyAndClose : t.detailsAndAi}
                  </button>

                  {/* Strict Owner-Only Delete Report for non-closed owned reports */}
                  {onDelete && isOwner && issue.status !== "resolved" && (
                    confirmDeleteId === issue.id ? (
                      <div className="w-full flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                        <span className="text-[11px] font-bold text-red-800">{t.confirmPermanentDelete}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(issue.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                          >
                            {t.yesDelete}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(issue.id)}
                        className="flex items-center justify-center gap-1 px-2.5 py-2 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold hover:bg-red-100 transition-colors"
                        title={t.deleteReport}
                      >
                        <Trash2 size={13} /> {t.deleteReport}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
