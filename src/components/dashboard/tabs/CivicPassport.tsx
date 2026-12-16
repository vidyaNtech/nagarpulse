"use client";
import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { Trophy, Star, Zap, CheckCircle2, Lock } from "lucide-react";
import { MapPin as MapPinType, LEADERBOARD, REWARDS } from "@/lib/mockData";
import { useSession } from "@/lib/session";
import { useLanguage } from "@/lib/languageStore";
import {
  CitizenImpactSummary,
  computeCitizenImpact,
  isIssueOwnedByUser,
} from "@/lib/civicScore";

interface Props {
  civicScore: number;
  impactSummary?: CitizenImpactSummary;
  issues: MapPinType[];
}

interface Badge {
  id: string;
  icon: string;
  label: string;
  desc: string;
  unlocked: boolean;
}

function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    if (value === 0) {
      setDisplay(0);
      return;
    }
    let start = 0;
    const end = value;
    const duration = 700;
    const stepMs = 16;
    const steps = Math.max(1, duration / stepMs);
    const increment = end / steps;
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setDisplay(end);
        clearInterval(timer);
      } else {
        setDisplay(Math.floor(start));
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [value]);
  return <span>{display.toLocaleString()}</span>;
}

export default function CivicPassport({ civicScore, impactSummary, issues }: Props) {
  const { user } = useSession();
  const { t, tierLabel } = useLanguage();
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<Set<string>>(new Set());

  const currentUserPhone = user?.mobile;
  const currentUserId = user?.mobile ? `cit_${user.mobile}` : undefined;

  const impact = useMemo(
    () =>
      impactSummary ??
      computeCitizenImpact(issues, currentUserPhone, currentUserId, 0),
    [impactSummary, issues, currentUserPhone, currentUserId],
  );

  const myIssues = useMemo(
    () => issues.filter((i) => isIssueOwnedByUser(i, currentUserPhone, currentUserId)),
    [issues, currentUserPhone, currentUserId],
  );

  const liveScore = impact.score ?? civicScore;
  const tierInfo = impact.tierInfo;
  const maxConfirmations = myIssues.reduce((acc, i) => Math.max(acc, i.confirmations), 0);

  // Merge the live logged-in citizen into the ward leaderboard dynamically
  const dynamicLeaderboard = useMemo(() => {
    const others = LEADERBOARD.filter(
      (e) => !(user && e.name.toLowerCase() === user.name.toLowerCase()),
    ).map((e) => ({
      name: e.name,
      avatar: e.avatar,
      points: e.points,
      tier: e.tier,
      resolved: e.resolved,
      isCurrentUser: false,
    }));

    const currentEntry = user
      ? {
          name: user.name,
          avatar: user.initials,
          points: liveScore,
          tier: tierInfo.tier.split(" ")[0],
          resolved: impact.issuesResolved,
          isCurrentUser: true,
        }
      : null;

    const combined = currentEntry ? [...others, currentEntry] : others;
    return combined
      .sort((a, b) => b.points - a.points)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }, [user, liveScore, tierInfo.tier, impact.issuesResolved]);

  const myRank = dynamicLeaderboard.find((e) => e.isCurrentUser)?.rank ?? 999;

  const badges: Badge[] = [
    {
      id: "first_report",
      icon: "📋",
      label: "First Reporter",
      desc: "Filed your first civic issue",
      unlocked: impact.issuesFiled >= 1,
    },
    {
      id: "confirmed_5",
      icon: "👍",
      label: "Community Voice",
      desc: "Received 5+ confirmations",
      unlocked: maxConfirmations >= 5,
    },
    {
      id: "resolved_1",
      icon: "✅",
      label: "Issue Closer",
      desc: "First issue resolved",
      unlocked: impact.issuesResolved >= 1,
    },
    {
      id: "resolved_3",
      icon: "🏆",
      label: "Ward Guardian",
      desc: "3 issues resolved",
      unlocked: impact.issuesResolved >= 3,
    },
    {
      id: "gold_tier",
      icon: "⭐",
      label: "Gold Tier",
      desc: "Reached Gold Civic Guardian",
      unlocked: liveScore >= 800,
    },
    {
      id: "top_3",
      icon: "🥇",
      label: "Leaderboard Top 3",
      desc: "In ward top 3 contributors",
      unlocked: myRank <= 3,
    },
  ];

  const handleRedeem = (id: string) => {
    setRedeeming(id);
    setTimeout(() => {
      setRedeemed((p) => { const n = new Set(p); n.add(id); return n; });
      setRedeeming(null);
    }, 1500);
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById("cert-print-style")) return;
    const style = document.createElement("style");
    style.id = "cert-print-style";
    style.textContent = `
      @media print {
        body > *:not(#cert-print-root) { display: none !important; }
        #cert-print-root { display: block !important; position: fixed; inset: 0; z-index: 9999; background: white; }
        .cert-no-print { display: none !important; }
        .cert-printable { break-inside: avoid; }
      }
    `;
    document.head.appendChild(style);
  }, []);

  const certCode = user
    ? `NGR-CERT-${user.name.replace(/\s/g, "").toUpperCase().slice(0, 6)}-2026`
    : "NGR-CERT-GUEST-2026";

  return (
    <div className="p-3 space-y-5">
      {/* ── Section 1: Passport Header ─────────────────────────────────── */}
      <div className="bg-gradient-to-br from-[#0F172A] to-[#1E293B] rounded-2xl p-4 text-white">
        <p className="text-xs text-white/40 uppercase tracking-widest mb-3 font-semibold">
          {t.civicImpactPassport}
        </p>

        {/* Avatar + name */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white font-black text-lg flex-shrink-0">
            {user?.initials ?? "?"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base text-white leading-tight truncate">
              {user?.name ?? "Citizen"}
            </p>
            <p className="text-xs text-white/50 truncate">
              {user?.wardName ?? ""}{user?.districtName ? ` · ${user.districtName}` : ""}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs px-3 py-1.5 rounded-full flex-shrink-0">
            <Trophy size={11} /> {tierLabel(tierInfo.tier)}
          </span>
        </div>

        {/* Score */}
        <div className="mb-3">
          <p className="text-xs text-white/50 uppercase tracking-wide mb-1">{t.civicScore}</p>
          <p className="text-4xl font-black tabular-nums text-white">
            <AnimatedCounter value={liveScore} />
          </p>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex justify-between text-xs text-white/40 mb-1">
            <span>→ {tierLabel(tierInfo.nextTierName)}</span>
            <span className="tabular-nums">{liveScore} / {tierInfo.nextMilestone}</span>
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${tierInfo.pct}%` }}
              transition={{ duration: 0.7 }}
            />
          </div>
        </div>
      </div>

      {/* ── Section 2: Impact Stats ────────────────────────────────────── */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          {t.yourImpact}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: t.issuesFiled, value: impact.issuesFiled, icon: "📋" },
            { label: t.issuesResolved, value: impact.issuesResolved, icon: "✅" },
            { label: t.confirmationsGiven, value: impact.confirmationsGiven, icon: "👍" },
            { label: t.wardRank, value: myRank <= 99 ? `#${myRank}` : "—", icon: "🏅" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-slate-200 rounded-xl p-3 text-center"
            >
              <p className="text-2xl mb-1">{stat.icon}</p>
              <p className="text-xl font-black text-slate-900">{stat.value}</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-tight">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Section 3: Civic Badges ────────────────────────────────────── */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          {t.civicBadges}
        </p>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex-shrink-0 w-24 flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all ${
                badge.unlocked
                  ? "bg-white border-slate-200 shadow-sm"
                  : "bg-slate-50 border-slate-100 opacity-60 grayscale"
              }`}
            >
              <div className="relative">
                <span className="text-2xl">{badge.icon}</span>
                {!badge.unlocked && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Lock size={12} className="text-slate-400" />
                  </div>
                )}
              </div>
              <p className="text-xs font-bold text-slate-800 leading-tight">{badge.label}</p>
              <p className="text-xs text-slate-400 leading-tight" style={{ fontSize: "9px" }}>
                {badge.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Section 4: Dynamic Score Breakdown ─────────────────────────── */}
      <div className="bg-gradient-to-br from-[#0F172A] to-[#1E293B] rounded-2xl p-4 text-white">
        <p className="text-xs text-white/40 uppercase tracking-wide mb-2 font-semibold">
          {t.scoreBreakdown}
        </p>
        <div className="space-y-1.5">
          {impact.breakdown.map((b, i) => (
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
          <div className="flex items-center justify-between text-xs pt-1.5 border-t border-white/10 mt-1">
            <span className="text-white/80 font-semibold">{t.totalLabel}</span>
            <span className="text-amber-300 font-black tabular-nums text-sm">
              {liveScore.toLocaleString()} pts
            </span>
          </div>
        </div>
      </div>

      {/* ── Section 5: Leaderboard ─────────────────────────────────────── */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          {user?.wardName ? `${user.wardName.split("•")[0].trim()} ${t.wardLeaderboard}` : t.wardLeaderboard}
        </p>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {dynamicLeaderboard.map((entry, i) => (
            <div
              key={`${entry.name}-${entry.rank}`}
              className={`flex items-center gap-3 px-3 py-2.5 ${
                i < dynamicLeaderboard.length - 1 ? "border-b border-slate-100" : ""
              } ${entry.isCurrentUser ? "bg-emerald-50/70" : ""}`}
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
                <p className="text-xs font-semibold text-slate-900">
                  {entry.name} {entry.isCurrentUser && <span className="text-emerald-600 font-bold">(You)</span>}
                </p>
                <p className="text-xs text-slate-400">{entry.resolved} issues resolved</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-800 tabular-nums">{entry.points.toLocaleString()}</p>
                <p className="text-xs text-amber-600">{entry.tier}</p>
              </div>
              {entry.rank <= 3 && (
                <Star size={12} className="text-amber-500 fill-amber-400 flex-shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Section 6: Redeemable Incentives ──────────────────────────── */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          {t.redeemableIncentives}
        </p>
        <div className="space-y-2">
          {REWARDS.map((reward) => {
            const canAfford = liveScore >= reward.pointsCost;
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
                        <Lock size={10} /> Need {(reward.pointsCost - liveScore).toLocaleString()} more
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
                      <CheckCircle2 size={11} /> {t.doneBtn}
                    </span>
                  ) : isRedeeming ? (
                    "..."
                  ) : (
                    t.redeemBtn
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Section 7: Municipal Certificate ──────────────────────────── */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          {t.municipalCertificate}
        </p>

        <div
          id="cert-print-root"
          className="cert-printable border-2 border-amber-200 rounded-2xl bg-amber-50/30 p-5 space-y-4 relative overflow-hidden"
        >
          {/* Decorative corner marks */}
          <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-amber-300 rounded-tl-sm" />
          <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-amber-300 rounded-tr-sm" />
          <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-amber-300 rounded-bl-sm" />
          <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-amber-300 rounded-br-sm" />

          {/* Certificate header */}
          <div className="text-center space-y-1">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center text-white font-black text-sm">
                NP
              </div>
              <span className="font-black text-slate-900 text-base tracking-tight">NagaraPulse</span>
            </div>
            <p className="text-xs text-slate-500 uppercase tracking-widest">
              Karnataka Municipal Governance Platform
            </p>
            <div className="border-t border-amber-200 my-2" />
            <p className="text-lg font-black text-slate-900 leading-tight">
              {t.certificateTitle}
            </p>
          </div>

          {/* Certificate body */}
          <div className="text-center space-y-3">
            <p className="text-xs text-slate-600 leading-relaxed">
              This certifies that
            </p>
            <p className="text-xl font-black text-slate-900">
              {user?.name ?? "Citizen"}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              of <span className="font-semibold text-slate-800">{user?.wardName ?? "Ward"}</span>,{" "}
              <span className="font-semibold text-slate-800">{user?.districtName ?? "District"}</span> has
              made verified civic contributions to the NagaraPulse governance platform.
            </p>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: t.issuesFiled, value: impact.issuesFiled },
              { label: t.issuesResolved, value: impact.issuesResolved },
              { label: t.civicScore, value: liveScore.toLocaleString() },
              { label: t.tierLabel, value: tierLabel(tierInfo.tier) },
            ].map((s) => (
              <div key={s.label} className="bg-white/70 border border-amber-100 rounded-xl px-3 py-2 text-center">
                <p className="text-sm font-black text-slate-900">{s.value}</p>
                <p className="text-xs text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Verification code + date */}
          <div className="text-center space-y-1">
            <p className="text-xs text-slate-400">Verification Code</p>
            <p className="font-mono font-bold text-slate-700 text-sm tracking-widest">{certCode}</p>
            <p className="text-xs text-slate-400">
              Issued: {new Date().toLocaleDateString("en-IN", { dateStyle: "long" })}
            </p>
          </div>

          {/* Signatures */}
          <div className="flex justify-around pt-2 border-t border-amber-200">
            {["Ward Councillor", "Municipal Commissioner"].map((sig) => (
              <div key={sig} className="text-center space-y-1">
                <div className="w-24 border-b border-slate-400 mx-auto mb-1" />
                <p className="text-xs text-slate-500">{sig}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Print button */}
        <button
          onClick={() => window.print()}
          className="cert-no-print mt-2 w-full flex items-center justify-center gap-2 py-2.5 bg-amber-600 text-white rounded-xl text-sm font-semibold hover:bg-amber-700 transition-colors"
        >
          {t.printCertificate}
        </button>
      </div>
    </div>
  );
}
