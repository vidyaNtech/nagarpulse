"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3, Trophy, TrendingUp, TrendingDown,
  MapPin as MapPinIcon, Clock, RotateCcw, Filter,
} from "lucide-react";
import { MapPin as MapPinType } from "@/lib/mockData";
import { computeWardScorecard, WardScore } from "@/lib/wardScorecard";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  issues: MapPinType[];
  onFilterWard: (wardName: string) => void;
}

type SortKey = "resolutionRate" | "total" | "avgTime";

function getRateColor(rate: number): { bar: string; text: string } {
  if (rate >= 70) return { bar: "#10b981", text: "#065f46" };
  if (rate >= 40) return { bar: "#f59e0b", text: "#92400e" };
  return { bar: "#ef4444", text: "#991b1b" };
}

function getRateBg(rate: number): string {
  if (rate >= 70) return "#d1fae5";
  if (rate >= 40) return "#fef3c7";
  return "#fee2e2";
}

function RankBadge({ rank }: { rank: number }) {
  const styles: Record<number, string> = {
    1: "bg-amber-400 text-amber-900",
    2: "bg-slate-300 text-slate-700",
    3: "bg-amber-700 text-white",
  };
  const cls = styles[rank] ?? "bg-slate-100 text-slate-500";
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 ${cls}`}>
      {rank <= 3 ? (rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉") : rank}
    </div>
  );
}

export default function WardScorecard({ issues, onFilterWard }: Props) {
  const { t } = useLanguage();
  const [sortKey, setSortKey] = useState<SortKey>("resolutionRate");
  const [activeWard, setActiveWard] = useState<string | null>(null);

  if (issues.length === 0) {
    return (
      <div className="p-8 text-center space-y-3">
        <BarChart3 size={32} className="mx-auto text-slate-300" />
        <p className="text-sm text-slate-400">No issue data available to compute ward rankings.</p>
      </div>
    );
  }

  const scores = computeWardScorecard(issues);

  const sorted = [...scores].sort((a, b) => {
    if (sortKey === "resolutionRate") return b.resolutionRate - a.resolutionRate;
    if (sortKey === "total") return b.total - a.total;
    if (sortKey === "avgTime") {
      const av = a.avgResolutionHours ?? Infinity;
      const bv = b.avgResolutionHours ?? Infinity;
      return av - bv;
    }
    return 0;
  });

  const handleRowClick = (wardName: string) => {
    setActiveWard(wardName);
    onFilterWard(wardName);
  };

  const SORT_BUTTONS: { key: SortKey; label: string }[] = [
    { key: "resolutionRate", label: t.resolutionPct },
    { key: "total",          label: t.totalIssuesSort },
    { key: "avgTime",        label: t.avgTime },
  ];

  return (
    <div className="p-3 space-y-4">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-0.5">
          <Trophy size={16} className="text-amber-500" />
          <p className="text-sm font-bold text-slate-900">{t.wardScorecard}</p>
        </div>
        <p className="text-xs text-slate-500 ml-6">{t.scorecardSub}</p>
      </div>

      {/* Sort buttons */}
      <div className="flex gap-1.5 flex-wrap">
        <span className="flex items-center gap-1 text-xs text-slate-400 mr-1">
          <Filter size={11} /> {t.sortLabel}
        </span>
        {SORT_BUTTONS.map((btn) => (
          <button
            key={btn.key}
            onClick={() => setSortKey(btn.key)}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
              sortKey === btn.key
                ? "bg-slate-900 text-white border-transparent"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Active ward filter toast */}
      <AnimatePresence>
        {activeWard && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2"
          >
            <MapPinIcon size={12} className="text-emerald-600 flex-shrink-0" />
            <p className="text-xs text-emerald-700 font-semibold flex-1">
              {t.filteringMapTo} <span className="font-bold">{activeWard}</span>
            </p>
            <button
              onClick={() => { setActiveWard(null); onFilterWard(""); }}
              className="text-emerald-500 hover:text-emerald-700 transition-colors"
              title="Clear ward filter"
            >
              <RotateCcw size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scorecard rows */}
      <div className="space-y-2">
        {sorted.map((ward, idx) => {
          const rateColor = getRateColor(ward.resolutionRate);
          const rateBg = getRateBg(ward.resolutionRate);
          const isActive = activeWard === ward.wardName;

          return (
            <motion.button
              key={ward.wardName}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              onClick={() => handleRowClick(ward.wardName)}
              className={`w-full text-left bg-white border rounded-xl p-3 hover:shadow-sm transition-all ${
                isActive
                  ? "border-emerald-400 bg-emerald-50/40 shadow-sm"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              {/* Row top */}
              <div className="flex items-center gap-2 mb-2">
                <RankBadge rank={ward.rank} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{ward.wardName}</p>
                  <p className="text-xs text-slate-400">{ward.districtName}</p>
                </div>
                <div
                  className="px-2 py-0.5 rounded-full text-xs font-black"
                  style={{ background: rateBg, color: rateColor.text }}
                >
                  {ward.resolutionRate}%
                </div>
              </div>

              {/* Resolution rate bar */}
              <div className="mb-2">
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: rateColor.bar }}
                    initial={{ width: 0 }}
                    animate={{ width: `${ward.resolutionRate}%` }}
                    transition={{ duration: 0.8, delay: idx * 0.04 + 0.1 }}
                  />
                </div>
              </div>

              {/* Stats row */}
              <div className="flex items-center gap-3 text-xs text-slate-500">
                {/* Total / Resolved */}
                <div className="flex items-center gap-1">
                  <BarChart3 size={10} className="text-slate-400" />
                  <span>
                    <span className="font-semibold text-slate-700">{ward.resolved}</span>
                    <span className="text-slate-400">/{ward.total} {t.resolved.replace("✅ ", "")}</span>
                  </span>
                </div>

                {/* Avg time */}
                <div className="flex items-center gap-1">
                  <Clock size={10} className="text-slate-400" />
                  <span>
                    {ward.avgResolutionHours !== null
                      ? <span className="font-semibold text-slate-700">{ward.avgResolutionHours}h</span>
                      : <span className="text-slate-400">—</span>
                    }
                  </span>
                </div>

                {/* Reopen rate */}
                {ward.reopenRate > 0 ? (
                  <div className="flex items-center gap-1 ml-auto">
                    <TrendingDown size={10} className="text-red-400" />
                    <span className="text-red-500 font-semibold">{ward.reopenRate}% reopen</span>
                  </div>
                ) : ward.resolved > 0 ? (
                  <div className="flex items-center gap-1 ml-auto">
                    <TrendingUp size={10} className="text-emerald-500" />
                    <span className="text-emerald-600 font-semibold">0% reopen</span>
                  </div>
                ) : null}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
