"use client";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Plus, Bell, LogOut, CheckCheck, ExternalLink } from "lucide-react";
import { getCivicTierInfo } from "@/lib/civicScore";
import { useSession } from "@/lib/session";
import { useNotifications, CivicNotification } from "@/lib/notificationStore";
import { useLanguage } from "@/lib/languageStore";
import LanguageSwitcher from "@/components/LanguageSwitcher";

interface Props {
  onReport: () => void;
  civicScore?: number;
  onOpenIssue?: (issueId: string, actionRating?: boolean) => void;
  onProfileClick?: () => void;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function statusColor(status: string): string {
  if (status === "resolved") return "text-emerald-600";
  if (status === "proof_uploaded") return "text-cyan-600";
  if (status === "work_in_progress") return "text-blue-600";
  if (status === "assigned") return "text-violet-600";
  if (status === "reopened") return "text-orange-600";
  return "text-slate-600";
}

function statusIcon(status: string, kind?: string): string {
  if (kind === "impact") return "🏆";
  if (kind === "delay") return "⏱";
  if (status === "resolved") return "✅";
  if (status === "proof_uploaded") return "📸";
  if (status === "work_in_progress") return "🔧";
  if (status === "assigned") return "👷";
  if (status === "reopened") return "↩";
  if (status === "pending_approval") return "⏳";
  return "🔔";
}

export default function DashboardHeader({
  onReport,
  civicScore: civicScoreProp,
  onOpenIssue,
  onProfileClick,
}: Props) {
  const { user, logout } = useSession();
  const router = useRouter();
  const { forCitizen, unreadCount, markRead, markAllRead } = useNotifications();
  const { lang, t, tierLabel } = useLanguage();

  const [bellOpen, setBellOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number }>({ top: 68, left: 16 });
  const bellRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const mobile = user?.mobile ?? "";
  const myNotifs = forCitizen(mobile);
  const unread = unreadCount(mobile);

  useEffect(() => {
    const updatePos = () => {
      if (!bellRef.current || typeof window === "undefined") return;
      const rect = bellRef.current.getBoundingClientRect();
      const width = Math.min(340, window.innerWidth - 16);
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
      setDropdownPos({ top: rect.bottom + 8, left });
    };
    if (bellOpen) updatePos();
    window.addEventListener("resize", updatePos);
    return () => window.removeEventListener("resize", updatePos);
  }, [bellOpen]);

  // Close dropdown on outside click (checking both bell button and portal dropdown)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (bellRef.current?.contains(target) || dropdownRef.current?.contains(target)) {
        return;
      }
      setBellOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const liveScore = civicScoreProp ?? 0;
  const tierInfo = getCivicTierInfo(liveScore);
  const pct = tierInfo.pct;

  const handleLogout = () => { logout(); router.replace("/"); };

  const handleNotifClick = (n: CivicNotification) => {
    markRead(n.id);
    setBellOpen(false);
    if (onOpenIssue) onOpenIssue(n.issueId, n.actionRating);
  };

  return (
    <header
      className="bg-[#0F172A] text-white px-2.5 sm:px-6 py-2.5 sm:py-3 flex items-center gap-1.5 sm:gap-3 shadow-lg z-30 relative flex-shrink-0 w-full max-w-full overflow-x-hidden"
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
      <div className={`flex items-center gap-1.5 border rounded-full px-2 sm:px-3 py-1 sm:py-1.5 ml-0.5 sm:ml-1 min-w-0 max-w-[125px] sm:max-w-[260px] ${
        user?.role === "authority" ? "bg-amber-500/10 border-amber-500/30"
        : user?.role === "subordinate" ? "bg-blue-500/10 border-blue-500/30"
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
          user?.role === "authority" ? "text-amber-400 flex-shrink-0"
          : user?.role === "subordinate" ? "text-blue-400 flex-shrink-0"
          : "text-emerald-400 flex-shrink-0"
        } />
        <span className="text-[11px] sm:text-xs font-semibold text-white/90 whitespace-nowrap truncate min-w-0">
          {user?.role === "authority" ? t.authorityBadge
           : user?.role === "subordinate" ? `🔧 ${user?.empId ?? "Field Officer"}`
           : `${user?.wardName ?? "Ward 24"}, ${user?.districtName ?? "Mysuru"}`}
        </span>
      </div>

      <div className="flex-1" />

      {/* Global Language Switcher */}
      <LanguageSwitcher dark />

      {/* Civic Score (citizen only) */}
      {user?.role === "citizen" && (
        <div className="hidden md:flex flex-col items-end gap-0.5 mr-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-400 tabular-nums">{liveScore.toLocaleString()} {t.pts}</span>
            <span className="text-xs bg-amber-500/20 border border-amber-500/30 text-amber-300 font-semibold px-2 py-0.5 rounded-full whitespace-nowrap">
              {tierLabel(tierInfo.tier)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-28 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <motion.div className="h-full bg-amber-400 rounded-full"
                initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, delay: 0.3 }} />
            </div>
            <span className="text-xs text-white/40 tabular-nums">{tierInfo.nextMilestone}</span>
          </div>
        </div>
      )}

      {/* Report CTA (citizen only) */}
      {user?.role === "citizen" && (
        <button onClick={onReport}
          className="hidden lg:flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-colors shadow-md shadow-emerald-900/40 flex-shrink-0">
          <Plus size={16} /> {t.reportCivicIssue}
        </button>
      )}

      {/* ── Notification Bell ── */}
      <div ref={bellRef} className="relative flex-shrink-0">
        <button
          onClick={() => setBellOpen((o) => !o)}
          className="relative p-2 rounded-lg hover:bg-white/10 transition-colors"
          aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ""}`}
        >
          <Bell size={18} />
          {/* Unread badge — WhatsApp/Instagram style */}
          <AnimatePresence>
            {unread > 0 && (
              <motion.span
                key="badge"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 25 }}
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center px-1 leading-none shadow-lg"
              >
                {unread > 9 ? "9+" : unread}
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        {/* Portal Dropdown (renders above Leaflet map, filters & right panel with zero clipping) */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {bellOpen && (
                <motion.div
                  ref={dropdownRef}
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, width: "min(340px, calc(100vw - 16px))" }}
                  className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-[9999]"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                    <div className="flex items-center gap-2">
                      <Bell size={14} className="text-slate-600" />
                      <span className="text-sm font-bold text-slate-800">{t.notifications}</span>
                      {unread > 0 && (
                        <span className="bg-red-500 text-white text-xs font-black px-1.5 py-0.5 rounded-full">{unread}</span>
                      )}
                    </div>
                    {unread > 0 && (
                      <button onClick={() => markAllRead(mobile)}
                        className="flex items-center gap-1 text-xs text-emerald-600 font-semibold hover:text-emerald-700 transition-colors">
                        <CheckCheck size={12} /> {t.markAllRead}
                      </button>
                    )}
                  </div>

                  {/* Notification list */}
                  <div className="max-h-80 overflow-y-auto">
                    {myNotifs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-slate-400 space-y-2">
                        <Bell size={28} className="opacity-20" />
                        <p className="text-sm font-semibold">{t.noNotifications}</p>
                        <p className="text-xs opacity-70">{t.noNotificationsSub}</p>
                      </div>
                    ) : (
                      myNotifs.map((n) => (
                        <button key={n.id} onClick={() => handleNotifClick(n)}
                          className={`w-full text-left flex items-start gap-3 px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors ${
                            !n.read
                              ? n.kind === "delay"
                                ? "bg-amber-50/75"
                                : n.kind === "impact"
                                ? "bg-emerald-50/75"
                                : "bg-blue-50/60"
                              : "bg-white"
                          }`}>
                          <span className="text-xl flex-shrink-0 mt-0.5">{statusIcon(n.statusTo, n.kind)}</span>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-bold leading-snug ${
                              n.kind === "delay"
                                ? "text-amber-900"
                                : n.kind === "impact"
                                ? "text-emerald-700"
                                : statusColor(n.statusTo)
                            }`}>
                              {n.message}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">{n.title}</p>
                            <div className="flex items-center justify-between mt-1 gap-1.5 flex-wrap">
                              <span className="text-[10px] text-slate-400">{timeAgo(n.at)}</span>
                              {n.kind === "impact" && typeof n.pointsDelta === "number" && (
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  +{n.pointsDelta} {t.pts}
                                </span>
                              )}
                              {n.kind === "delay" && n.extraTimeLabel && (
                                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  ⏱ {n.extraTimeLabel}
                                </span>
                              )}
                              {n.actionRating && (
                                <span className="flex items-center gap-0.5 text-[10px] text-amber-600 font-semibold">
                                  <ExternalLink size={9} /> {t.rateAndVerify}
                                </span>
                              )}
                            </div>
                          </div>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-1.5" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )}
      </div>

      {/* Clickable Profile Avatar */}
      <button
        type="button"
        onClick={onProfileClick}
        title={lang === "kn" ? "ನಾಗರಿಕ ಪ್ರೊಫೈಲ್ ತೆರೆಯಿರಿ" : lang === "hi" ? "नागरिक प्रोफ़ाइल खोलें" : "Open Citizen Profile"}
        aria-label="Open Citizen Profile"
        className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ring-emerald-400/40 hover:ring-emerald-300 transition-all cursor-pointer"
      >
        {user?.initials ?? "RK"}
      </button>

      {/* Logout */}
      <button onClick={handleLogout} title={t.logout}
        className="flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg border border-white/20 text-white/70 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold flex-shrink-0">
        <LogOut size={14} /><span className="hidden sm:block">{t.logout}</span>
      </button>
    </header>
  );
}
