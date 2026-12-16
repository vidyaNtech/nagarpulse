"use client";
import { Sparkles, Clock, ShieldCheck, AlertCircle } from "lucide-react";
import { IssueCategory, IssueSeverity } from "@/lib/mockData";
import { computeCitizenResolutionEstimate } from "@/lib/aiAnalyzer";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  image?: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title?: string;
  description?: string;
  landmark?: string;
  extraTimeHours?: number;
  extraTimeLabel?: string;
  delayReason?: string;
  delayUpdatedBy?: string;
}

export default function CitizenAiEstimateCard({
  image,
  category,
  severity,
  title,
  description,
  landmark,
  extraTimeHours,
  extraTimeLabel,
  delayReason,
  delayUpdatedBy,
}: Props) {
  const { lang } = useLanguage();
  const est = computeCitizenResolutionEstimate({
    image,
    category,
    severity,
    title,
    description,
    landmark,
    extraTimeHours,
    lang,
  });

  const copy =
    lang === "kn"
      ? {
          header: "AI ಚಿತ್ರ ಮತ್ತು ತೀವ್ರತಾ ಪರಿಹಾರ ಸಮಯ ವಿಶ್ಲೇಷಣೆ",
          imgSection: "AI ಚಿತ್ರ ಮತ್ತು ತೀವ್ರತಾ ಮೌಲ್ಯಮಾಪನ",
          minTime: "ಪರಿಹರಿಸಲು ಕನಿಷ್ಠ ಅಗತ್ಯವಿರುವ ಸಮಯ",
          whyLabel: "ಇದು ಏಕೆ ಇಷ್ಟು ಸಮಯ ತೆಗೆದುಕೊಳ್ಳುತ್ತದೆ",
          delayBadge: "ಅಧಿಕೃತ ಸಮಯ ವಿಸ್ತರಣೆ",
        }
      : lang === "hi"
      ? {
          header: "AI फोटो व गंभीरता समाधान समय मूल्यांकन",
          imgSection: "AI फोटो और गंभीरता आकलन",
          minTime: "समाधान के लिए न्यूनतम आवश्यक समय",
          whyLabel: "इसमें यह समय क्यों लगता है",
          delayBadge: "आधिकारिक समय विस्तार अपडेट",
        }
      : {
          header: "AI Image & Severity Time-to-Resolve Analysis",
          imgSection: "AI Image & Severity Assessment",
          minTime: "Minimum Time Required to Solve",
          whyLabel: "Why It Takes That Time",
          delayBadge: "Official Time-Window Extension",
        };

  return (
    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/60 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
            <Sparkles size={14} />
          </div>
          <p className="text-xs font-extrabold text-slate-900 truncate">{copy.header}</p>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 tabular-nums">
          {est.complexityScore}/100
        </span>
      </div>

      {/* Minimum Time Required Banner */}
      <div className="bg-slate-900 text-white rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
          <Clock size={14} className="flex-shrink-0" />
          <span>{copy.minTime}</span>
        </div>
        <span className="text-sm font-black text-white">{est.minTimeLabel}</span>
      </div>

      {/* Image & Severity Assessment */}
      <div className="bg-white/95 border border-slate-200 rounded-xl px-3 py-2 space-y-0.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
          <ShieldCheck size={11} className="text-emerald-600" /> {copy.imgSection}
        </p>
        <p className="text-xs text-slate-700 leading-relaxed">{est.imageSeverityAssessment}</p>
      </div>

      {/* Why It Takes That Time */}
      <div className="bg-sky-50/80 border border-sky-200 rounded-xl px-3 py-2 space-y-0.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
          {copy.whyLabel}
        </p>
        <p className="text-xs text-sky-900 leading-relaxed">{est.whyItTakesThatTime}</p>
      </div>

      {/* Official Delay / Time Extension Notice if reported by Authority / Subordinate */}
      {delayReason && extraTimeLabel && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 space-y-0.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1">
            <AlertCircle size={11} className="text-amber-600" />
            {copy.delayBadge}: {extraTimeLabel}
          </p>
          <p className="text-xs text-amber-800 leading-snug">
            {delayUpdatedBy ? <strong>{delayUpdatedBy}: </strong> : null}
            {delayReason}
          </p>
        </div>
      )}
    </div>
  );
}
