"use client";
import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X, RotateCcw, MapPin as MapPinIcon } from "lucide-react";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { IssueCategory } from "@/lib/mockData";
import { CATEGORY_CONFIG } from "@/lib/categoryConfig";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface MapFilters {
  status: string;        // "all" | "critical" | "work_in_progress" | "resolved" | "mine"
  category: string;      // "" | IssueCategory
  search: string;
  ward: string;          // "" | wardName — set programmatically by WardScorecard
}

const DEFAULT_FILTERS: MapFilters = { status: "all", category: "", search: "", ward: "" };

const STATUS_PILLS = [
  { key: "all",              label: "All Issues" },
  { key: "critical",         label: "🔴 Critical" },
  { key: "work_in_progress", label: "🔵 In Progress" },
  { key: "resolved",         label: "✅ Resolved" },
  { key: "mine",             label: "👤 Mine" },
] as const;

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
}

export default function MapFilterBar({ filters, onFiltersChange, onDistrictChange }: Props) {
  const [district, setDistrict] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const setStatus = (s: string) => onFiltersChange({ ...filters, status: s });
  const setCategory = (c: string) => onFiltersChange({ ...filters, category: c === filters.category ? "" : c });
  const setSearch = (q: string) => onFiltersChange({ ...filters, search: q });

  const isDirty =
    filters.status !== "all" || filters.category !== "" || filters.search !== "" || filters.ward !== "";

  const handleDistrictChange = (val: string) => {
    setDistrict(val);
    if (val) onDistrictChange(val);
  };

  return (
    <div className="flex flex-col gap-1.5 items-center">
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

      {/* Row 1: status pills + search + reset — single line on desktop */}
      <div className="flex flex-wrap lg:flex-nowrap lg:overflow-x-auto gap-1.5 items-center justify-center lg:justify-start">
        {STATUS_PILLS.map((pill) => (
          <button
            key={pill.key}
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

        {/* Search toggle */}
        <button
          onClick={() => { setSearchOpen((o) => !o); if (searchOpen) setSearch(""); }}
          className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm border transition-all backdrop-blur-sm ${
            searchOpen || filters.search
              ? "bg-[#0F172A] text-white border-transparent"
              : "bg-white/90 text-slate-600 border-slate-200 hover:bg-white"
          }`}
          aria-label="Search"
        >
          {searchOpen ? <X size={13} /> : <Search size={13} />}
        </button>

        {/* Reset button — only visible when filters are dirty */}
        {isDirty && (
          <button
            onClick={() => {
              onFiltersChange(DEFAULT_FILTERS);
              setSearchOpen(false);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-200 shadow-sm hover:bg-red-100 transition-all backdrop-blur-sm"
          >
            <RotateCcw size={11} /> Reset
          </button>
        )}

        {/* District flyTo */}
        <div className="relative">
          <select
            value={district}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="appearance-none bg-white/90 backdrop-blur-sm border border-slate-200 rounded-full px-3 py-1.5 pr-7 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Fly to district"
          >
            <option value="">Fly to District…</option>
            {KARNATAKA_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {/* Row 2: category chips — single line on desktop */}
      <div className="flex flex-wrap lg:flex-nowrap lg:overflow-x-auto gap-1 items-center justify-center lg:justify-start">
        {CATEGORY_KEYS.map((cat) => {
          const cfg = CATEGORY_CONFIG[cat];
          const active = filters.category === cat;
          return (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm border transition-all backdrop-blur-sm whitespace-nowrap`}
              style={
                active
                  ? { background: cfg.color, color: "#fff", borderColor: "transparent" }
                  : { background: "rgba(255,255,255,0.9)", color: cfg.color, borderColor: cfg.bg }
              }
            >
              <span>{CAT_SYMBOLS[cat]}</span> {cfg.label}
            </button>
          );
        })}
      </div>

      {/* Row 3: search box (animated) */}
      {searchOpen && (
        <div className="relative w-72">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issues, landmarks…"
            className="w-full pl-8 pr-9 py-2 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200 shadow-sm text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 placeholder-slate-400"
          />
          {filters.search && (
            <button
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
