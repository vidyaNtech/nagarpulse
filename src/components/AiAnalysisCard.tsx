"use client";
import {
  Sparkles, Users, Wrench, IndianRupee, ShieldAlert,
  MapPin, ExternalLink, RefreshCw, ShieldCheck, AlertTriangle,
} from "lucide-react";
import { AiIssueAnalysis, IssueCategory } from "@/lib/mockData";
import { translations } from "@/lib/i18n";
import { useLanguage } from "@/lib/languageStore";
import {
  WorkOrderLang,
  getWorkOrderCopy,
  translateAuditSummary,
  translateMaterialName,
  translatePermanentFix,
  translateWorkforceRole,
} from "@/lib/workOrderI18n";

interface Props {
  analysis: AiIssueAnalysis;
  compact?: boolean;
  hideInternalAudit?: boolean;
  onRefresh?: () => void;
  title?: string;
  lang?: WorkOrderLang;
  category?: IssueCategory;
}

const AUDIT_RULE_I18N: Record<WorkOrderLang, Record<string, string>> = {
  en: {
    "Duplicate Invoice Ref": "Duplicate Invoice Ref",
    "Duplicate Proof Image": "Duplicate Proof Image",
    "Duplicate Claim Amount": "Duplicate Claim Amount",
    "Budget Overrun Check": "Budget Overrun Check",
  },
  kn: {
    "Duplicate Invoice Ref": "ನಕಲಿ ಬಿಲ್ ಸಂಖ್ಯೆ ಪರಿಶೀಲನೆ",
    "Duplicate Proof Image": "ನಕಲಿ ಫೋಟೋ ಪರಿಶೀಲನೆ",
    "Duplicate Claim Amount": "ಸಮಾನ ವೆಚ್ಚ ಮೊತ್ತ ಪರಿಶೀಲನೆ",
    "Budget Overrun Check": "ಬಜೆಟ್ ಮಿತಿ ಪರಿಶೀಲನೆ",
  },
  hi: {
    "Duplicate Invoice Ref": "डुप्लिकेट बिल संदर्भ जांच",
    "Duplicate Proof Image": "डुप्लिकेट प्रमाण फोटो जांच",
    "Duplicate Claim Amount": "समान दावा राशि जांच",
    "Budget Overrun Check": "बजट सीमा जांच",
  },
};

const FORMULA_CAPTION_I18N: Record<WorkOrderLang, string> = {
  en: "Deterministic rule: Base Labor & BOM × Daily Index × Complexity + Safety Buffer",
  kn: "ನಿರ್ಣಾಯಕ ನಿಯಮ: ಮೂಲ ಕಾರ್ಮಿಕ + ಸಾಮಗ್ರಿ × ದೈನಂದಿನ ಸೂಚ್ಯಂಕ × ಸಂಕೀರ್ಣತೆ + ಸುರಕ್ಷತೆ",
  hi: "निश्चित नियम: आधार श्रम व सामग्री × दैनिक सूचकांक × जटिलता + सुरक्षा बफर",
};

export default function AiAnalysisCard({
  analysis,
  compact = false,
  hideInternalAudit = false,
  onRefresh,
  title,
  lang: langProp,
  category,
}: Props) {
  const { lang: ctxLang } = useLanguage();
  const lang = langProp ?? ctxLang;
  const t = translations[lang] ?? translations.en;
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
  const localizedAuditSummary = translateAuditSummary(audit, lang);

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
              {analysis.rateDateIndex} · ×{analysis.dailyRateMultiplier} · {analysis.complexityScore}/100
            </p>
            {!compact && (
              <p className="text-[10px] text-slate-500 mt-0.5">
                {FORMULA_CAPTION_I18N[lang]}
              </p>
            )}
          </div>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 transition-colors"
          >
            <RefreshCw size={11} /> {t.aiRefreshBtn}
          </button>
        )}
      </div>

      {/* Key KPIs */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-white rounded-xl border border-slate-200 px-2 py-2">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-center gap-1">
            <Users size={10} /> {t.aiCrew}
          </p>
          <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
            {analysis.workforce.totalWorkers} {t.aiWorkersUnit}
          </p>
          <p className="text-[10px] text-slate-500">
            {analysis.workforce.estimatedDurationDays}{t.dayShort} {t.estShort}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-2 py-2">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center justify-center gap-1">
            <Wrench size={10} /> {t.aiMaterials}
          </p>
          <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
            {analysis.materials.length} {t.aiItemsUnit}
          </p>
          <p className="text-[10px] text-slate-500">
            ₹{analysis.materialCostInr.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="bg-indigo-600 text-white rounded-xl px-2 py-2 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-indigo-200 flex items-center justify-center gap-1">
            <IndianRupee size={10} /> {t.aiEstCost}
          </p>
          <p className="text-sm font-black tabular-nums mt-0.5">
            ₹{analysis.estimatedTotalCostInr.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-indigo-100">
            {t.aiLabor} ₹{analysis.laborCostInr.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Image Inspection Signal */}
      <div className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
          {t.aiImageComplexity}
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
                    {r.count}× {translateWorkforceRole(r.role, lang)}
                  </p>
                  <p className="text-[11px] text-slate-500">{r.reason}</p>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-600 flex-shrink-0">
                  ₹{r.dailyWageInr}/{t.dayShort}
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
                  <strong>{m.quantity}</strong> · {translateMaterialName(m.name, lang)}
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
            {loc.district} · #{loc.wardNumber} ({loc.wardName})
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
          {t.googleMapsBtn} <ExternalLink size={10} />
        </a>
      </div>

      {/* AI Fund Misuse Detection Audit (internal to Authority / Subordinate, hidden from Citizen view) */}
      {!hideInternalAudit && (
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
            {t.aiFundMisuseAudit}{" "}
            {audit.variancePct !== undefined ? `(${audit.variancePct >= 0 ? "+" : ""}${audit.variancePct}%)` : ""}
          </p>
          <p className="text-xs leading-snug mt-0.5">{localizedAuditSummary}</p>
          {!compact && audit.auditRules && audit.auditRules.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {audit.auditRules.map((r, i) => (
                <span
                  key={i}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                    r.status === "flagged"
                      ? "bg-red-100 border-red-300 text-red-800"
                      : r.status === "watch"
                      ? "bg-amber-100 border-amber-300 text-amber-900"
                      : "bg-white/80 border-emerald-200 text-emerald-800"
                  }`}
                >
                  {r.status === "pass" ? "✓" : r.status === "watch" ? "⚠" : "✕"}{" "}
                  {AUDIT_RULE_I18N[lang]?.[r.rule] ?? r.rule}: {r.detail}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
