"use client";
import {
  Sparkles, Users, Wrench, IndianRupee, ShieldAlert,
  MapPin, ExternalLink, RefreshCw, ShieldCheck, AlertTriangle,
} from "lucide-react";
import { AiIssueAnalysis, IssueCategory } from "@/lib/mockData";
import {
  WorkOrderLang,
  getWorkOrderCopy,
  translatePermanentFix,
} from "@/lib/workOrderI18n";

interface Props {
  analysis: AiIssueAnalysis;
  compact?: boolean;
  onRefresh?: () => void;
  title?: string;
  lang?: WorkOrderLang;
  category?: IssueCategory;
}

export default function AiAnalysisCard({
  analysis,
  compact = false,
  onRefresh,
  title,
  lang = "en",
  category,
}: Props) {
  const { fundMisuseAudit: audit, locationBreakdown: loc } = analysis;
  const copy = getWorkOrderCopy(lang);
  const effectiveTitle = title ?? copy.aiSummaryTitle;
  const localizedPlan = category
    ? translatePermanentFix(
        category,
        loc.landmark,
        loc.wardName,
        loc.district,
        analysis.permanentFixPlan,
        lang,
      )
    : analysis.permanentFixPlan;

  const auditStyle =
    audit.status === "flagged"
      ? "bg-red-50 border-red-300 text-red-900"
      : audit.status === "watch"
      ? "bg-amber-50 border-amber-300 text-amber-900"
      : "bg-emerald-50 border-emerald-200 text-emerald-900";

  return (
    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-slate-50 via-indigo-50/40 to-sky-50/40 p-3.5 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
            <Sparkles size={14} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-indigo-950 truncate">{effectiveTitle}</p>
            <p className="text-[10px] font-mono text-indigo-700">
              Daily Index ({analysis.rateDateIndex}): ×{analysis.dailyRateMultiplier} · Complexity {analysis.complexityScore}/100
            </p>
          </div>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 transition-colors"
          >
            <RefreshCw size={11} /> Refresh AI
          </button>
        )}
      </div>

      {/* Key KPIs */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-white rounded-xl border border-slate-200 px-2 py-2">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-center gap-1">
            <Users size={10} /> Crew
          </p>
          <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
            {analysis.workforce.totalWorkers} Workers
          </p>
          <p className="text-[10px] text-slate-500">{analysis.workforce.estimatedDurationDays}d est.</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-2 py-2">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-center gap-1">
            <Wrench size={10} /> Materials
          </p>
          <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
            {analysis.materials.length} Items
          </p>
          <p className="text-[10px] text-slate-500">
            ₹{analysis.materialCostInr.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="bg-indigo-600 text-white rounded-xl px-2 py-2 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-indigo-200 flex items-center justify-center gap-1">
            <IndianRupee size={10} /> AI Est. Cost
          </p>
          <p className="text-sm font-black tabular-nums mt-0.5">
            ₹{analysis.estimatedTotalCostInr.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-indigo-100">Labor ₹{analysis.laborCostInr.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {/* Image Inspection Signal */}
      <div className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
          AI Image &amp; Site Complexity Signal
        </p>
        <p className="text-xs text-slate-700 leading-relaxed">{analysis.imageSignalSummary}</p>
      </div>

      {!compact && (
        <>
          {/* Workforce Roles */}
          <div className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {copy.requiredWorkers}
            </p>
            {analysis.workforce.roles.map((r, i) => (
              <div key={i} className="flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800">
                    {r.count}× {r.role}
                  </p>
                  <p className="text-[11px] text-slate-500">{r.reason}</p>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-600 flex-shrink-0">
                  ₹{r.dailyWageInr}/day
                </span>
              </div>
            ))}
          </div>

          {/* Bill of Materials */}
          <div className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {copy.materialsList} (₹{analysis.safetyContingencyInr.toLocaleString("en-IN")})
            </p>
            {analysis.materials.map((m, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-700 truncate">
                  <strong>{m.quantity}</strong> · {m.name}
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-700 flex-shrink-0">
                  ₹{m.lineTotalInr.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Permanent Fix & Prevention Plan */}
      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-0.5">
          {copy.permanentFixTitle}
        </p>
        <p className="text-xs text-emerald-900 leading-relaxed">{localizedPlan}</p>
      </div>

      {/* Location Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
            <MapPin size={11} className="text-red-500 flex-shrink-0" />
            {loc.district} · Ward #{loc.wardNumber} ({loc.wardName})
          </p>
          <p className="text-[10px] text-slate-500 font-mono truncate">
            {loc.landmark} · {loc.lat.toFixed(4)}°N, {loc.lng.toFixed(4)}°E
          </p>
        </div>
        <a
          href={loc.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-700 hover:bg-sky-100 flex-shrink-0"
        >
          Google Maps <ExternalLink size={10} />
        </a>
      </div>

      {/* AI Fund Misuse Detection Audit */}
      <div className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${auditStyle}`}>
        {audit.status === "flagged" ? (
          <ShieldAlert size={15} className="text-red-600 flex-shrink-0 mt-0.5" />
        ) : audit.status === "watch" ? (
          <AlertTriangle size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />
        ) : (
          <ShieldCheck size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-wider">
            AI Fund Misuse Audit {audit.variancePct !== undefined ? `(${audit.variancePct >= 0 ? "+" : ""}${audit.variancePct}% Variance)` : ""}
          </p>
          <p className="text-xs leading-snug mt-0.5">{audit.summary}</p>
        </div>
      </div>
    </div>
  );
}
