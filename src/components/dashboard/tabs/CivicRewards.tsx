"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Star, Zap, CheckCircle2, Lock } from "lucide-react";
import { CIVIC_SCORE, LEADERBOARD, REWARDS } from "@/lib/mockData";

interface Props {
  /** Live score passed down from DashboardLayout so it stays in sync */
  civicScore: number;
}

export default function CivicRewards({ civicScore }: Props) {
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<Set<string>>(new Set());

  // Clamp progress between the two tier thresholds (1000 → 1500)
  const pct = Math.min(100, Math.max(0,
    Math.round(((civicScore - 1000) / (CIVIC_SCORE.nextMilestone - 1000)) * 100)
  ));

  const handleRedeem = (id: string) => {
    setRedeeming(id);
    setTimeout(() => {
      setRedeemed((p) => { const n = new Set(p); n.add(id); return n; });
      setRedeeming(null);
    }, 1500);
  };

  return (
    <div className="p-3 space-y-4">
      {/* Score card */}
      <div className="bg-gradient-to-br from-[#0F172A] to-[#1E293B] rounded-2xl p-4 text-white">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs text-white/60 uppercase tracking-wide">Civic Score</p>
            <p className="text-3xl font-black tabular-nums">{civicScore.toLocaleString()}</p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs px-3 py-1.5 rounded-full">
              <Trophy size={12} /> {CIVIC_SCORE.tier}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex justify-between text-xs text-white/50 mb-1">
            <span>Progress to {CIVIC_SCORE.nextTierName}</span>
            <span className="tabular-nums">{civicScore} / {CIVIC_SCORE.nextMilestone}</span>
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, delay: 0.2 }}
            />
          </div>
        </div>

        {/* Score breakdown — each row: pointsEach × count = subtotal */}
        <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
          <p className="text-xs text-white/40 uppercase tracking-wide mb-1.5">Score Breakdown</p>
          {CIVIC_SCORE.breakdown.map((b, i) => (
            <div key={i} className="flex items-center justify-between text-xs gap-2">
              <span className="text-white/60 flex-1">{b.label}</span>
              <span className="tabular-nums text-right whitespace-nowrap">
                <span className="text-amber-300 font-bold">+{b.pointsEach} pts</span>
                <span className="text-white/30 mx-1">×</span>
                <span className="text-white/50">{b.count}</span>
                <span className="text-white/20 ml-1.5">=</span>
                <span className="ml-1.5 text-amber-200 font-black">{b.subtotal}</span>
              </span>
            </div>
          ))}
          {/* Total row */}
          <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10 mt-1">
            <span className="text-white/80 font-semibold">Total</span>
            <span className="text-amber-300 font-black tabular-nums text-sm">
              {CIVIC_SCORE.breakdown.reduce((acc, b) => acc + b.subtotal, 0).toLocaleString()} pts
            </span>
          </div>
        </div>
      </div>

      {/* Leaderboard */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Ward 24 Leaderboard
        </p>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {LEADERBOARD.map((entry, i) => (
            <div
              key={entry.rank}
              className={`flex items-center gap-3 px-3 py-2.5 ${
                i < LEADERBOARD.length - 1 ? "border-b border-slate-100" : ""
              } ${entry.rank === 3 ? "bg-amber-50/50" : ""}`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 ${
                  entry.rank === 1
                    ? "bg-amber-400 text-amber-900"
                    : entry.rank === 2
                    ? "bg-slate-300 text-slate-700"
                    : entry.rank === 3
                    ? "bg-amber-700 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {entry.rank}
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700 flex-shrink-0">
                {entry.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900">{entry.name}</p>
                <p className="text-xs text-slate-400">{entry.resolved} issues resolved</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-800 tabular-nums">{entry.points.toLocaleString()}</p>
                <p className="text-xs text-amber-600">{entry.tier}</p>
              </div>
              {entry.rank === 3 && (
                <Star size={12} className="text-amber-500 fill-amber-400 flex-shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Rewards */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Redeemable Incentives
        </p>
        <div className="space-y-2">
          {REWARDS.map((reward) => {
            const canAfford = civicScore >= reward.pointsCost;
            const isRedeemed = redeemed.has(reward.id);
            const isRedeeming = redeeming === reward.id;

            return (
              <div
                key={reward.id}
                className={`bg-white border rounded-xl p-3 flex items-start gap-3 ${
                  canAfford ? "border-slate-200" : "border-slate-100 opacity-60"
                }`}
              >
                <div className="text-2xl flex-shrink-0">{reward.icon}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{reward.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{reward.description}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums">
                      <Zap size={11} /> {reward.pointsCost.toLocaleString()} pts
                    </span>
                    {!canAfford && (
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Lock size={10} /> Need {(reward.pointsCost - civicScore).toLocaleString()} more
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => !isRedeemed && canAfford && handleRedeem(reward.id)}
                  disabled={!canAfford || isRedeemed || isRedeeming}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isRedeemed
                      ? "bg-emerald-100 text-emerald-700 cursor-default"
                      : canAfford
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "bg-slate-100 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  {isRedeemed ? (
                    <span className="flex items-center gap-1">
                      <CheckCircle2 size={11} /> Done
                    </span>
                  ) : isRedeeming ? (
                    "..."
                  ) : (
                    "Redeem"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
