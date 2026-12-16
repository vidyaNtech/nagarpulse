"use client";
import { motion } from "framer-motion";
import { FastForward, RotateCcw, Clock } from "lucide-react";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  simOffset: number;                       // milliseconds of simulated time added
  onAdvance: (ms: number) => void;
  onReset: () => void;
}

function fmt(ms: number): string {
  if (ms === 0) return "Live";
  const h = Math.round(ms / 3_600_000);
  if (h < 24) return `+${h}h`;
  return `+${Math.floor(h / 24)}d ${h % 24}h`;
}

export default function TimeDemoBar({ simOffset, onAdvance, onReset }: Props) {
  const { t } = useLanguage();
  const isSimulated = simOffset > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-2 px-4 py-1.5 bg-indigo-950/90 backdrop-blur-sm border-b border-indigo-800/60 text-xs text-indigo-200"
    >
      <Clock size={12} className="text-indigo-400 flex-shrink-0" />
      <span className="font-semibold text-indigo-300 mr-1">{t.demoTimeWarp}</span>

      {/* Current offset indicator */}
      <span
        className={`font-black tabular-nums px-2 py-0.5 rounded-full border ${
          isSimulated
            ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
            : "bg-indigo-800/40 border-indigo-700/40 text-indigo-400"
        }`}
      >
        {fmt(simOffset)}
      </span>

      <div className="flex items-center gap-1 ml-1">
        <button
          onClick={() => onAdvance(6 * 3_600_000)}
          className="px-2 py-0.5 rounded-md bg-indigo-700/50 hover:bg-indigo-600/60 text-indigo-200 font-semibold transition-colors flex items-center gap-1"
          title="Advance simulated time by 6 hours"
        >
          <FastForward size={11} /> +6h
        </button>
        <button
          onClick={() => onAdvance(24 * 3_600_000)}
          className="px-2 py-0.5 rounded-md bg-indigo-700/50 hover:bg-indigo-600/60 text-indigo-200 font-semibold transition-colors flex items-center gap-1"
          title="Advance simulated time by 24 hours"
        >
          <FastForward size={11} /> +24h
        </button>
        <button
          onClick={() => onAdvance(72 * 3_600_000)}
          className="px-2 py-0.5 rounded-md bg-indigo-700/50 hover:bg-indigo-600/60 text-indigo-200 font-semibold transition-colors flex items-center gap-1"
          title="Advance simulated time by 3 days (force breaches)"
        >
          <FastForward size={11} /> +3d
        </button>
      </div>

      {isSimulated && (
        <button
          onClick={onReset}
          className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-900/40 hover:bg-red-800/50 text-red-300 font-semibold transition-colors"
          title="Reset to live time"
        >
          <RotateCcw size={11} /> Reset
        </button>
      )}

      <span className="ml-auto text-indigo-500 italic hidden sm:block">
        SLA countdowns react in real-time ·
        {isSimulated ? ` Showing time as of ${new Date(Date.now() + simOffset).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : " Currently live"}
      </span>
    </motion.div>
  );
}
