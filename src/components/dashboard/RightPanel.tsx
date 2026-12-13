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

interface Props {
  issues: MapPinType[];
  civicScore: number;
  filters: MapFilters;
  simOffset?: number;
  onFiltersChange: (f: MapFilters) => void;
  onConfirm: (id: string) => void;
  onViewResolved: (issue: MapPinType) => void;
  onPinFocus: (issue: MapPinType) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  panelWidth: number;
  onFilterWard: (wardName: string) => void;
}

const TABS = [
  { key: "feed",      label: "Ward Feed",  icon: <Layers    size={14} /> },
  { key: "reports",   label: "My Reports", icon: <FileText  size={14} /> },
  { key: "passport",  label: "Passport",   icon: <BookOpen  size={14} /> },
  { key: "scorecard", label: "Scorecard",  icon: <BarChart3 size={14} /> },
] as const;

type Tab = (typeof TABS)[number]["key"];

export default function RightPanel({
  issues,
  civicScore,
  filters,
  simOffset = 0,
  onFiltersChange,
  onConfirm,
  onViewResolved,
  onPinFocus,
  collapsed,
  onToggleCollapse,
  panelWidth,
  onFilterWard,
}: Props) {
  const [tab, setTab] = useState<Tab>("feed");

  return (
    <div className="relative h-full w-full flex overflow-hidden">
      {/* Collapse toggle */}
      <button
        onClick={onToggleCollapse}
        className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full z-20 w-6 h-14 rounded-l-xl bg-white border border-r-0 border-slate-200 flex items-center justify-center shadow-md hover:bg-slate-50 transition-colors"
        aria-label={collapsed ? "Expand panel" : "Collapse panel"}
      >
        {collapsed
          ? <ChevronLeft  size={14} className="text-slate-500" />
          : <ChevronRight size={14} className="text-slate-500" />
        }
      </button>

      {!collapsed && (
        <div
          className="h-full flex flex-col bg-white/90 backdrop-blur-md border-l border-slate-200/80 shadow-2xl overflow-hidden"
          style={{ width: panelWidth }}
        >
          {/* Tab bar */}
          <div className="flex border-b border-slate-200 bg-white flex-shrink-0 px-1 pt-2 gap-0.5 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`relative flex items-center gap-1.5 px-2.5 py-2.5 rounded-t-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${
                  tab === t.key ? "text-emerald-700" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {t.icon} {t.label}
                {tab === t.key && (
                  <motion.div
                    layoutId="tabIndicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 rounded-full"
                  />
                )}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto">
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
                    issues={issues}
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
                    issues={issues.filter((i) => i.isMine)}
                    onViewResolved={onViewResolved}
                    onPinFocus={onPinFocus}
                  />
                )}
                {tab === "passport" && (
                  <CivicPassport civicScore={civicScore} issues={issues} />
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
