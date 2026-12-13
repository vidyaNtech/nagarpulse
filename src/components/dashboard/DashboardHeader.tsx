"use client";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MapPin, Plus, Bell, LogOut } from "lucide-react";
import { CIVIC_SCORE } from "@/lib/mockData";
import { useSession } from "@/lib/session";

interface Props {
  onReport: () => void;
  civicScore?: number;
}

export default function DashboardHeader({ onReport, civicScore: civicScoreProp }: Props) {
  const { user, logout } = useSession();
  const router = useRouter();

  const liveScore = civicScoreProp ?? CIVIC_SCORE.current;

  const pct = Math.min(
    100,
    Math.round(((liveScore - 1000) / (CIVIC_SCORE.nextMilestone - 1000)) * 100)
  );

  const handleLogout = () => {
    logout();
    router.replace("/");
  };

  return (
    <header
      className="bg-[#0F172A] text-white px-4 sm:px-6 py-3 flex items-center gap-3 shadow-lg z-30 relative flex-shrink-0"
      style={{ height: "64px" }}
    >
      {/* Brand */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
          <span className="text-emerald-400 font-black text-xs">NP</span>
        </div>
        <span className="font-extrabold text-base tracking-tight hidden sm:block">
          Nagar<span className="text-emerald-400">Pulse</span>
        </span>
      </div>

      {/* Ward Lock Badge */}
      <div className={`flex items-center gap-1.5 border rounded-full px-3 py-1.5 ml-1 ${
        user?.role === "authority"
          ? "bg-amber-500/10 border-amber-500/30"
          : user?.role === "subordinate"
          ? "bg-blue-500/10 border-blue-500/30"
          : "bg-white/[0.08] border-white/[0.15]"
      }`}>
        <span className="relative flex h-2 w-2 flex-shrink-0">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            user?.role === "authority" ? "bg-amber-400" : user?.role === "subordinate" ? "bg-blue-400" : "bg-emerald-400"
          }`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${
            user?.role === "authority" ? "bg-amber-400" : user?.role === "subordinate" ? "bg-blue-400" : "bg-emerald-400"
          }`} />
        </span>
        <MapPin size={12} className={
          user?.role === "authority" ? "text-amber-400 flex-shrink-0" :
          user?.role === "subordinate" ? "text-blue-400 flex-shrink-0" : "text-emerald-400 flex-shrink-0"
        } />
        <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
          {user?.role === "authority" ? "🏛 Authority" :
           user?.role === "subordinate" ? `🔧 ${user?.empId ?? "Field Officer"}` :
           `${user?.wardName ?? "Ward 24 • Kuvempunagar"}, ${user?.districtName ?? "Mysuru"}`}
        </span>
      </div>

      <div className="flex-1" />

      {/* Civic Score */}
      <div className="hidden md:flex flex-col items-end gap-0.5 mr-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-amber-400 tabular-nums">
            {liveScore.toLocaleString()} Pts
          </span>
          <span className="text-xs bg-amber-500/20 border border-amber-500/30 text-amber-300 font-semibold px-2 py-0.5 rounded-full whitespace-nowrap">
            {CIVIC_SCORE.tier}
          </span>        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-28 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-amber-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, delay: 0.3 }}
            />
          </div>
          <span className="text-xs text-white/40 tabular-nums">{CIVIC_SCORE.nextMilestone}</span>
        </div>
      </div>

      {/* Report CTA */}
      <button
        onClick={onReport}
        className="hidden lg:flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-colors shadow-md shadow-emerald-900/40 flex-shrink-0"
      >
        <Plus size={16} />
        Report Civic Issue
      </button>

      {/* Bell */}
      <button
        className="relative p-2 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
        aria-label="Notifications"
      >
        <Bell size={18} />
        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
      </button>

      {/* Avatar / initials */}
      <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-xs font-bold flex-shrink-0">
        {user?.initials ?? "RK"}
      </div>

      {/* Logout */}
      <button
        onClick={handleLogout}
        title="Logout"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold flex-shrink-0"
      >
        <LogOut size={14} />
        <span className="hidden sm:block">Logout</span>
      </button>
    </header>
  );
}
