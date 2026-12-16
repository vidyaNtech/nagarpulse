"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin as MapPinType } from "@/lib/mockData";
import CommunityFeed from "./tabs/CommunityFeed";
import MyReports from "./tabs/MyReports";
import CivicPassport from "./tabs/CivicPassport";
import WardScorecard from "./tabs/WardScorecard";
import { Layers, FileText, BookOpen, BarChart3, ChevronLeft, ChevronRight } from "lucide-react";
import { MapFilters } from "./MapFilterBar";
import { CitizenImpactSummary, isIssueOwnedByUser, normalizeOwnerKey } from "@/lib/civicScore";
import { useSession } from "@/lib/session";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  issues: MapPinType[];
  cityIssuesCount?: number;
  filteredIssues?: MapPinType[];
  selectedIssueId?: string | null;
  civicScore: number;
  impactSummary?: CitizenImpactSummary;
  filters: MapFilters;
  simOffset?: number;
  onFiltersChange: (f: MapFilters) => void;
  onConfirm: (id: string) => void;
  onViewResolved: (issue: MapPinType) => void;
  onPinFocus: (issue: MapPinType) => void;
  onDelete?: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onFilterWard: (wardName: string) => void;
}

type Tab = "feed" | "reports" | "passport" | "scorecard";

export default function RightPanel({
  issues,
  cityIssuesCount,
  filteredIssues,
  selectedIssueId,
  civicScore,
  impactSummary,
  filters,
  simOffset = 0,
  onFiltersChange,
  onConfirm,
  onViewResolved,
  onPinFocus,
  onDelete,
  collapsed,
  onToggleCollapse,
  onFilterWard,
}: Props) {
  const { user } = useSession();
  const { t } = useLanguage();
  const ownerKey = normalizeOwnerKey(user?.mobile);
  const currentUserPhone = ownerKey || undefined;
  const currentUserId = ownerKey ? `cit_${ownerKey}` : undefined;

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "feed",      label: t.wardFeed,     icon: <Layers    size={14} /> },
    { key: "reports",   label: t.myReportsTab, icon: <FileText  size={14} /> },
    { key: "passport",  label: t.passport,     icon: <BookOpen  size={14} /> },
    { key: "scorecard", label: t.scorecard,    icon: <BarChart3 size={14} /> },
  ];

  const [tab, setTab] = useState<Tab>("feed");
  const syncedFeedIssues = filteredIssues ?? issues;
  const allMyReports = issues.filter((i) =>
    isIssueOwnedByUser(i, currentUserPhone, currentUserId),
  );
  const syncedMyReports = allMyReports.filter((i) => {
    if (filters.category && i.category !== filters.category) return false;
    if (filters.priority && (i.priority ?? "normal") !== filters.priority) return false;
    const q = filters.search.trim().toLowerCase();
    if (q) {
      const hay = `${i.title} ${i.landmark} ${i.description} ${i.ticketId} ${i.wardName ?? ""} ${i.districtName ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const totalMyCount = allMyReports.length;

  return (
    <div className="relative h-full w-full flex overflow-hidden">
      {/* Collapse toggle */}
      <button
        onClick={onToggleCollapse}
        className="hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full z-20 w-6 h-14 rounded-l-xl bg-white border border-r-0 border-slate-200 items-center justify-center shadow-md hover:bg-slate-50 transition-colors"
        aria-label={collapsed ? "Expand panel" : "Collapse panel"}
      >
        {collapsed
          ? <ChevronLeft  size={14} className="text-slate-500" />
          : <ChevronRight size={14} className="text-slate-500" />
        }
      </button>

      {!collapsed && (
        <div className="h-full w-full flex flex-col bg-white/90 backdrop-blur-md border-l border-slate-200/80 shadow-2xl overflow-hidden">
          {/* Tab bar */}
          <div className="flex border-b border-slate-200 bg-white flex-shrink-0 px-1 pt-2 gap-0.5 overflow-x-auto">
            {TABS.map((t) => {
              const badgeCount =
                t.key === "feed"
                  ? syncedFeedIssues.length
                  : t.key === "reports"
                  ? syncedMyReports.length
                  : null;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`relative flex items-center gap-1.5 px-2.5 py-2.5 rounded-t-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${
                    tab === t.key ? "text-emerald-700" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {t.icon} {t.label}
                  {badgeCount !== null && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                  {tab === t.key && (
                    <motion.div
                      layoutId="tabIndicator"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab content */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                {tab === "feed" && (
                  <CommunityFeed
                    issues={syncedFeedIssues}
                    totalCount={cityIssuesCount ?? issues.length}
                    selectedIssueId={selectedIssueId}
                    filters={filters}
                    simOffset={simOffset}
                    onFiltersChange={onFiltersChange}
                    onConfirm={onConfirm}
                    onViewResolved={onViewResolved}
                    onPinFocus={onPinFocus}
                  />
                )}
                {tab === "reports" && (
                  <MyReports
                    issues={syncedMyReports}
                    totalMyCount={totalMyCount}
                    selectedIssueId={selectedIssueId}
                    filters={filters}
                    onFiltersChange={onFiltersChange}
                    onViewResolved={onViewResolved}
                    onPinFocus={onPinFocus}
                    onDelete={onDelete}
                  />
                )}
                {tab === "passport" && (
                  <CivicPassport civicScore={civicScore} impactSummary={impactSummary} issues={issues} />
                )}
                {tab === "scorecard" && (
                  <WardScorecard issues={issues} onFilterWard={onFilterWard} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
