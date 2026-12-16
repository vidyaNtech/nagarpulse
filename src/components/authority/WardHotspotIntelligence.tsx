"use client";
import { useState, useMemo } from "react";
import {
  Sparkles, MapPin as MapPinIcon, Flame, ShieldCheck, Star, ChevronDown, ChevronUp, Users,
} from "lucide-react";
import { MapPin, Subordinate } from "@/lib/mockData";
import { CATEGORY_CONFIG } from "@/lib/categoryConfig";
import { getSlaInfo } from "@/lib/slaUtils";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  districtName: string;
  districtIssues: MapPin[];
  fieldStaff: Subordinate[];
  simOffset?: number;
}

export default function WardHotspotIntelligence({
  districtName,
  districtIssues,
  fieldStaff,
  simOffset = 0,
}: Props) {
  const { lang, catLabel } = useLanguage();
  const [expanded, setExpanded] = useState(true);

  const analysis = useMemo(() => {
    const wardMap = new Map<
      string,
      {
        wardName: string;
        total: number;
        unresolved: number;
        resolved: number;
        slaCompliant: number;
        slaTracked: number;
        catCounts: Record<string, number>;
        landmarkCounts: Record<string, number>;
        rootCauses: Record<string, number>;
        ratings: number[];
        officerName?: string;
        officerId?: string;
      }
    >();

    for (const iss of districtIssues) {
      const wn = iss.assignedWard ?? iss.wardName ?? iss.ward ?? "Ward 1";
      const entry = wardMap.get(wn) ?? {
        wardName: wn,
        total: 0,
        unresolved: 0,
        resolved: 0,
        slaCompliant: 0,
        slaTracked: 0,
        catCounts: {},
        landmarkCounts: {},
        rootCauses: {},
        ratings: [],
      };
      entry.total += 1;
      if (iss.status === "resolved") entry.resolved += 1;
      else entry.unresolved += 1;

      const sla = getSlaInfo(iss, simOffset);
      if (sla) {
        entry.slaTracked += 1;
        if (sla.status !== "breached") entry.slaCompliant += 1;
      } else if (iss.status === "resolved") {
        entry.slaTracked += 1;
        entry.slaCompliant += 1;
      }

      entry.catCounts[iss.category] = (entry.catCounts[iss.category] ?? 0) + 1;
      const lm = (iss.landmark ?? wn).trim();
      entry.landmarkCounts[lm] = (entry.landmarkCounts[lm] ?? 0) + 1;
      const rc = (iss.rootCause ?? "Infrastructure wear").trim();
      entry.rootCauses[rc] = (entry.rootCauses[rc] ?? 0) + 1;

      if (typeof iss.citizenRating === "number") {
        entry.ratings.push(iss.citizenRating);
      }
      if (!entry.officerName && (iss.assignedSubordinateName || iss.assignedTo)) {
        entry.officerName = iss.assignedSubordinateName ?? iss.assignedTo;
        entry.officerId = iss.assignedSubordinateId ?? iss.assignedToId;
      }
      wardMap.set(wn, entry);
    }

    // Backfill mapped subordinate per ward if not yet assigned on a ticket
    const wardsRanked = Array.from(wardMap.values())
      .map((w) => {
        const staffMatch = fieldStaff.find(
          (s) => s.wardName === w.wardName || (w.officerId && s.empId === w.officerId),
        );
        const topCat = Object.entries(w.catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] as
          | MapPin["category"]
          | undefined;
        const topLandmark = Object.entries(w.landmarkCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? w.wardName;
        const topCause = Object.entries(w.rootCauses).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Repeated civic wear";
        const avgRating =
          w.ratings.length > 0
            ? Number((w.ratings.reduce((a, b) => a + b, 0) / w.ratings.length).toFixed(1))
            : staffMatch?.rating ?? null;
        const slaPct = w.slaTracked > 0 ? Math.round((w.slaCompliant / w.slaTracked) * 100) : 100;

        return {
          ...w,
          topCat,
          topLandmark,
          topCause,
          officerName: w.officerName ?? staffMatch?.name ?? "Unassigned",
          officerId: w.officerId ?? staffMatch?.empId,
          avgRating,
          ratedCount: w.ratings.length,
          slaPct,
        };
      })
      .sort((a, b) => b.total - a.total || b.unresolved - a.unresolved);

    // District-wide #1 hotspot & recurring category
    const globalCats: Record<string, number> = {};
    const globalLandmarks: Record<string, { count: number; ward: string; cause: string; cat: MapPin["category"] }> = {};
    for (const iss of districtIssues) {
      globalCats[iss.category] = (globalCats[iss.category] ?? 0) + 1;
      const key = (iss.landmark ?? iss.wardName ?? "Ward Spot").trim();
      const prev = globalLandmarks[key];
      if (!prev) {
        globalLandmarks[key] = {
          count: 1,
          ward: iss.wardName ?? "",
          cause: iss.rootCause || "Surface & utility degradation",
          cat: iss.category,
        };
      } else {
        prev.count += 1;
      }
    }
    const topGlobalCat = (Object.entries(globalCats).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      "pothole") as MapPin["category"];
    const topGlobalCatCount = globalCats[topGlobalCat] ?? 0;
    const topSpotEntry = Object.entries(globalLandmarks).sort((a, b) => b[1].count - a[1].count)[0];

    return {
      wardsRanked,
      topGlobalCat,
      topGlobalCatCount,
      topSpotName: topSpotEntry?.[0] ?? "Main Corridor",
      topSpotCount: topSpotEntry?.[1].count ?? 0,
      topSpotWard: topSpotEntry?.[1].ward ?? "",
      topSpotCause: topSpotEntry?.[1].cause ?? "Recurring stress & drainage wear",
    };
  }, [districtIssues, fieldStaff, simOffset]);

  if (districtIssues.length === 0) return null;

  const titleText =
    lang === "kn"
      ? `AI ವಾರ್ಡ್ ಮತ್ತು ಹಾಟ್‌ಸ್ಪಾಟ್ ವಿಶ್ಲೇಷಣೆ — ${districtName}`
      : lang === "hi"
      ? `AI वार्ड एवं हॉटस्पॉट विश्लेषण — ${districtName}`
      : `AI Ward & Hotspot Intelligence — ${districtName}`;

  const topCatCfg = CATEGORY_CONFIG[analysis.topGlobalCat];

  return (
    <div className="mx-3 mt-3 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/50 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-indigo-50/60 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
            <Sparkles size={14} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-indigo-950 truncate">{titleText}</p>
            <p className="text-[11px] text-slate-500 truncate">
              #1 Hotspot: <strong>{analysis.wardsRanked[0]?.wardName}</strong> ·{" "}
              {catLabel(analysis.topGlobalCat)} ({analysis.topGlobalCatCount})
            </p>
          </div>
        </div>
        {expanded ? <ChevronUp size={15} className="text-slate-400" /> : <ChevronDown size={15} className="text-slate-400" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1 grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* 1. Ward Problem Concentration */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Flame size={11} className="text-red-500" />
              {lang === "kn"
                ? "ವಾರ್ಡ್ ಸಮಸ್ಯೆ ಸಾಂದ್ರತೆ"
                : lang === "hi"
                ? "वार्ड समस्या सघनता"
                : "Ward Problem Concentration"}
            </p>
            <div className="space-y-1.5">
              {analysis.wardsRanked.slice(0, 4).map((w, idx) => (
                <div key={w.wardName} className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-800 truncate">
                      {idx + 1}. {w.wardName}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 flex-shrink-0">
                      <strong>{w.total}</strong> ({w.unresolved} open)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{
                        width: `${Math.max(15, Math.round((w.total / Math.max(1, analysis.wardsRanked[0]?.total ?? 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Most Common Problem & Exact Hotspot */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <MapPinIcon size={11} className="text-amber-600" />
              {lang === "kn"
                ? "ಪ್ರಮುಖ ಸಮಸ್ಯೆ ಮತ್ತು ಹಾಟ್‌ಸ್ಪಾಟ್"
                : lang === "hi"
                ? "मुख्य समस्या और हॉटस्पॉट"
                : "#1 Recurring Problem & Hotspot"}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                style={{ color: topCatCfg.color, background: topCatCfg.bg }}
              >
                {catLabel(analysis.topGlobalCat)} ({analysis.topGlobalCatCount})
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Top issue in {districtName}
              </span>
            </div>
            <div className="bg-amber-50/80 border border-amber-200 rounded-lg px-2.5 py-2 space-y-1">
              <p className="text-xs font-bold text-amber-950">
                📍 {analysis.topSpotName}
                {analysis.topSpotCount > 1 ? ` (${analysis.topSpotCount} reports)` : ""}
              </p>
              <p className="text-[11px] text-amber-800 leading-snug">
                <strong>Why recurring:</strong> {analysis.topSpotCause}
              </p>
            </div>
          </div>

          {/* 3. Responsible Ward Officer Attribution */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Users size={11} className="text-emerald-600" />
              {lang === "kn"
                ? "ಜವಾಬ್ದಾರಿಯುತ ವಾರ್ಡ್ ಅಧಿಕಾರಿಗಳು"
                : lang === "hi"
                ? "जिम्मेदार वार्ड अधिकारी प्रदर्शन"
                : "Ward Subordinate Attribution"}
            </p>
            <div className="space-y-1.5">
              {analysis.wardsRanked.slice(0, 4).map((w) => (
                <div
                  key={w.wardName}
                  className="flex items-center justify-between gap-2 text-xs bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {w.officerName}
                      {w.officerId ? <span className="font-mono text-[10px] text-slate-500 ml-1">({w.officerId})</span> : null}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">{w.wardName}</p>
                  </div>
                  <div className="text-right flex-shrink-0 text-[10px] space-y-0.5">
                    <p className="font-bold text-emerald-700 flex items-center justify-end gap-1">
                      <ShieldCheck size={10} /> {w.resolved}/{w.total} · {w.slaPct}% SLA
                    </p>
                    {w.avgRating !== null && (
                      <p className="font-bold text-amber-700 flex items-center justify-end gap-0.5">
                        <Star size={10} className="fill-amber-400 text-amber-500" /> {w.avgRating}/5
                        {w.ratedCount > 0 ? ` (${w.ratedCount})` : ""}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
