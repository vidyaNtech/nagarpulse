"use client";
import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X, RotateCcw, MapPin as MapPinIcon } from "lucide-react";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { IssueCategory } from "@/lib/mockData";
import { CATEGORY_CONFIG } from "@/lib/categoryConfig";
import { useLanguage } from "@/lib/languageStore";
import {
  MapFilters,
  DEFAULT_FILTERS,
  isFilterDirty,
  clearIssueFiltersKeepingCity,
} from "@/lib/issueFilters";

export type { MapFilters };
export { DEFAULT_FILTERS };

const CATEGORY_KEYS: IssueCategory[] = ["pothole", "traffic", "streetlight", "waste", "drainage", "flyover"];

// ── Category icon symbols for map pins (rendered as plain SVG text) ───────────
export const CAT_SYMBOLS: Record<IssueCategory, string> = {
  pothole:     "⚠",
  traffic:     "🚗",
  streetlight: "💡",
  waste:       "🗑",
  drainage:    "💧",
  flyover:     "🏗",
};

interface Props {
  filters: MapFilters;
  onFiltersChange: (f: MapFilters) => void;
  onDistrictChange: (districtId: string) => void;
  userWardName?: string;
  userDistrictId?: string;
  filteredCount?: number;
  totalCount?: number;
}

export default function MapFilterBar({
  filters,
  onFiltersChange,
  onDistrictChange,
  userWardName,
  userDistrictId,
  filteredCount,
  totalCount,
}: Props) {
  const { t, catLabel } = useLanguage();
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const STATUS_PILLS = [
    { key: "all",              label: t.allIssues },
    { key: "critical",         label: t.critical },
    { key: "work_in_progress", label: t.inProgress },
    { key: "resolved",         label: t.resolved },
    { key: "mine",             label: t.mine },
  ] as const;

  const PRIORITY_OPTIONS = [
    { key: "",             label: t.allPriorities },
    { key: "critical_sla", label: `🔥 ${t.prioCriticalSla}` },
    { key: "urgent",       label: `⚡ ${t.prioUrgent}` },
    { key: "normal",       label: t.prioNormal },
  ] as const;

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const setStatus = (s: string) => onFiltersChange({ ...filters, status: s });
  const setCategory = (c: string) => onFiltersChange({ ...filters, category: c === filters.category ? "" : c });
  const setPriority = (p: string) => onFiltersChange({ ...filters, priority: p });
  const setSearch = (q: string) => onFiltersChange({ ...filters, search: q });

  const isDirty = isFilterDirty(filters);

  const handleDistrictChange = (val: string) => {
    onDistrictChange(val);
  };

  const handleMyAreaToggle = () => {
    if (!userWardName) return;
    if (filters.ward === userWardName) {
      onFiltersChange({ ...filters, ward: "" });
      return;
    }
    if (userDistrictId && filters.districtId !== userDistrictId) {
      onDistrictChange(userDistrictId);
    }
    onFiltersChange({
      ...filters,
      districtId: userDistrictId ?? filters.districtId,
      ward: userWardName,
    });
  };

  return (
    <div className="flex flex-col gap-1.5 items-center w-full max-w-full overflow-hidden">
      {/* Active ward filter pill — quick to see, quick to clear */}
      {filters.ward && (
        <div className="flex items-center gap-1.5 self-center px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-bold shadow-sm">
          <MapPinIcon size={11} className="text-indigo-200" />
          <span className="max-w-[220px] truncate">{filters.ward}</span>
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, ward: "" })}
            className="w-4 h-4 rounded-full bg-white/20 hover:bg-white/40 flex items-center justify-center transition-colors"
            aria-label="Clear ward filter"
          >
            <X size={10} />
          </button>
        </div>
      )}

      {/* Row 1: status pills + area scope + priority + search + reset + city */}
      <div className="flex flex-wrap lg:flex-nowrap lg:overflow-x-auto gap-1.5 items-center justify-center lg:justify-start w-full">
        {STATUS_PILLS.map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setStatus(pill.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all border backdrop-blur-sm whitespace-nowrap ${
              filters.status === pill.key
                ? "bg-[#0F172A] text-white border-transparent shadow-md"
                : "bg-white/90 text-slate-700 border-slate-200 hover:bg-white"
            }`}
          >
            {pill.label}
          </button>
        ))}

        {/* Area scope toggle: All Wards vs My Area */}
        {userWardName && (
          <button
            type="button"
            onClick={handleMyAreaToggle}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all border backdrop-blur-sm whitespace-nowrap ${
              filters.ward === userWardName
                ? "bg-emerald-600 text-white border-transparent shadow-md"
                : "bg-white/90 text-slate-700 border-slate-200 hover:bg-white"
            }`}
            title={filters.ward === userWardName ? "Showing My Area — click for All Wards" : "Showing All Wards — click for My Area"}
          >
            {filters.ward === userWardName ? t.myArea : t.allWards}
          </button>
        )}

        {/* Priority / Urgency filter */}
        <div className="relative">
          <select
            value={filters.priority ?? ""}
            onChange={(e) => setPriority(e.target.value)}
            className={`appearance-none border rounded-full px-3 py-1.5 pr-7 text-xs font-semibold shadow-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
              filters.priority
                ? "bg-amber-600 text-white border-transparent"
                : "bg-white/90 text-slate-700 border-slate-200 hover:bg-white"
            }`}
            aria-label="Filter by priority"
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key} className="text-slate-800 bg-white">
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={11}
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
              filters.priority ? "text-white" : "text-slate-400"
            }`}
          />
        </div>

        {/* Search toggle */}
        <button
          type="button"
          onClick={() => { setSearchOpen((o) => !o); if (searchOpen) setSearch(""); }}
          className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm border transition-all backdrop-blur-sm flex-shrink-0 ${
            searchOpen || filters.search
              ? "bg-[#0F172A] text-white border-transparent"
              : "bg-white/90 text-slate-600 border-slate-200 hover:bg-white"
          }`}
          aria-label="Search"
        >
          {searchOpen ? <X size={13} /> : <Search size={13} />}
        </button>

        {/* Reset button — clears status/category/priority/ward/search in active city */}
        {isDirty && (
          <button
            type="button"
            onClick={() => {
              onFiltersChange(clearIssueFiltersKeepingCity(filters));
              setSearchOpen(false);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-200 shadow-sm hover:bg-red-100 transition-all backdrop-blur-sm whitespace-nowrap"
          >
            <RotateCcw size={11} /> {t.reset}
          </button>
        )}

        {/* City / District selector — synchronized with BOTH Map and Side Panel */}
        <div className="relative">
          <select
            value={filters.districtId ?? ""}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="appearance-none bg-white/90 backdrop-blur-sm border border-slate-200 rounded-full px-3 py-1.5 pr-7 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Select city or district"
          >
            <option value="">{t.allCities}</option>
            {KARNATAKA_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Live synced count pill */}
        {typeof filteredCount === "number" && typeof totalCount === "number" && (
          <span className="ml-auto px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold tabular-nums whitespace-nowrap">
            {filteredCount} / {totalCount} {t.pins}
          </span>
        )}
      </div>

      {/* Row 2: category chips — single line on desktop */}
      <div className="flex flex-wrap lg:flex-nowrap lg:overflow-x-auto gap-1 items-center justify-center lg:justify-start w-full">
        {CATEGORY_KEYS.map((cat) => {
          const cfg = CATEGORY_CONFIG[cat];
          const active = filters.category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm border transition-all backdrop-blur-sm whitespace-nowrap"
              style={
                active
                  ? { background: cfg.color, color: "#fff", borderColor: "transparent" }
                  : { background: "rgba(255,255,255,0.9)", color: cfg.color, borderColor: cfg.bg }
              }
            >
              <span>{CAT_SYMBOLS[cat]}</span> {catLabel(cat)}
            </button>
          );
        })}
      </div>

      {/* Row 3: search box (animated) */}
      {searchOpen && (
        <div className="relative w-full max-w-xs sm:w-72">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchIssues}
            className="w-full pl-8 pr-9 py-2 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200 shadow-sm text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 placeholder-slate-400"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
