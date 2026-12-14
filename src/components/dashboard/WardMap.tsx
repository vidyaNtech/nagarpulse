"use client";
import { useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ThumbsUp, Eye, AlertTriangle, Car, Zap, Trash2, Droplets, Building2 } from "lucide-react";
import { MapPin as MapPinType } from "@/lib/mockData";
import { STATUS_CONFIG, CATEGORY_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { useIssues } from "@/lib/issueStore";
import { useSession } from "@/lib/session";
import { filterIssues, DEFAULT_FILTERS } from "@/lib/issueFilters";

interface Props {
  issues?: MapPinType[];
  filter?: string;
  categoryFilter?: string;
  wardFilter?: string;
  onFilterChange?: (f: string) => void;
  onPinClick?: (issue: MapPinType) => void;
  selectedPin?: MapPinType | null;
  onClosePin?: () => void;
  highlightedIssueId?: string | null;
}

const FILTERS = [
  { key: "all", label: "All Issues" },
  { key: "critical", label: "High Severity" },
  { key: "work_in_progress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
  { key: "mine", label: "My Reports" },
];

// Map pin icon by category
function PinIcon({ category }: { category: MapPinType["category"] }) {
  const size = 11;
  const icons = {
    pothole: <AlertTriangle size={size} />,
    traffic: <Car size={size} />,
    streetlight: <Zap size={size} />,
    waste: <Trash2 size={size} />,
    drainage: <Droplets size={size} />,
    flyover: <Building2 size={size} />,
  };
  return <>{icons[category]}</>;
}

function getFilteredIssues(
  issues: MapPinType[],
  filter: string,
  activeHighlightId: string | null,
  categoryFilter?: string,
  wardFilter?: string,
  currentUserPhone?: string,
  currentUserId?: string,
) {
  return filterIssues(
    issues,
    {
      ...DEFAULT_FILTERS,
      status: filter || "all",
      category: categoryFilter ?? "",
      ward: wardFilter ?? "",
    },
    { keepIssueId: activeHighlightId, currentUserPhone, currentUserId },
  );
}

// SVG Ward 24 street topology (realistic Kuvempunagar geometry)
function WardSVGBase() {
  return (
    <>
      {/* Background */}
      <rect width="800" height="600" fill="#e8eff8" />

      {/* Neighboring ward fills — dimmed */}
      <polygon points="0,0 280,0 260,180 80,200 0,160" fill="#d4dde8" opacity="0.6" />
      <polygon points="520,0 800,0 800,220 580,200 500,80" fill="#d4dde8" opacity="0.6" />
      <polygon points="0,420 100,400 120,600 0,600" fill="#d4dde8" opacity="0.6" />
      <polygon points="680,380 800,350 800,600 660,600" fill="#d4dde8" opacity="0.6" />

      {/* Main Ward 24 boundary */}
      <polygon
        points="160,60 620,40 680,180 700,420 580,540 220,560 100,440 80,200"
        fill="#dbeafe"
        stroke="#2563eb"
        strokeWidth="2"
        strokeDasharray="8 4"
        opacity="0.5"
      />

      {/* Filled ward interior */}
      <polygon
        points="160,60 620,40 680,180 700,420 580,540 220,560 100,440 80,200"
        fill="#eff6ff"
        stroke="none"
        opacity="0.7"
      />

      {/* Major roads */}
      <line x1="160" y1="60" x2="620" y2="40" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
      <line x1="680" y1="180" x2="700" y2="420" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
      <line x1="80" y1="200" x2="100" y2="440" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
      <line x1="220" y1="560" x2="580" y2="540" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
      {/* Bogadi Main Road diagonal */}
      <line x1="160" y1="60" x2="100" y2="440" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
      <line x1="620" y1="40" x2="700" y2="420" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
      {/* Internal grid streets */}
      <line x1="130" y1="200" x2="680" y2="195" stroke="#e2e8f0" strokeWidth="4" />
      <line x1="120" y1="300" x2="695" y2="295" stroke="#e2e8f0" strokeWidth="4" />
      <line x1="130" y1="400" x2="665" y2="390" stroke="#e2e8f0" strokeWidth="4" />
      <line x1="250" y1="80" x2="260" y2="530" stroke="#e2e8f0" strokeWidth="4" />
      <line x1="390" y1="60" x2="400" y2="550" stroke="#e2e8f0" strokeWidth="4" />
      <line x1="530" y1="50" x2="555" y2="535" stroke="#e2e8f0" strokeWidth="4" />

      {/* Road labels */}
      <text x="390" y="30" textAnchor="middle" fontSize="10" fill="#64748b" fontFamily="Inter,sans-serif" fontWeight="600">Bogadi Ring Road</text>
      <text x="720" y="300" textAnchor="middle" fontSize="10" fill="#64748b" fontFamily="Inter,sans-serif" fontWeight="600" transform="rotate(90,720,300)">Infosys Rd</text>
      <text x="390" y="572" textAnchor="middle" fontSize="10" fill="#64748b" fontFamily="Inter,sans-serif" fontWeight="600">Kuvempunagar Main St</text>

      {/* Circle / roundabout */}
      <circle cx="460" cy="160" r="22" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="3" />
      <circle cx="460" cy="160" r="10" fill="#e2e8f0" />
      <text x="460" y="197" textAnchor="middle" fontSize="9" fill="#64748b" fontFamily="Inter,sans-serif">Circle</text>

      {/* Park */}
      <ellipse cx="310" cy="460" rx="40" ry="28" fill="#bbf7d0" stroke="#86efac" strokeWidth="1.5" opacity="0.8" />
      <text x="310" y="464" textAnchor="middle" fontSize="9" fill="#15803d" fontFamily="Inter,sans-serif" fontWeight="600">Park</text>

      {/* Market */}
      <rect x="330" y="378" width="42" height="30" rx="4" fill="#fef3c7" stroke="#fcd34d" strokeWidth="1.5" opacity="0.8" />
      <text x="351" y="397" textAnchor="middle" fontSize="9" fill="#92400e" fontFamily="Inter,sans-serif" fontWeight="600">Market</text>

      {/* Flyover indicator */}
      <rect x="505" y="295" width="130" height="12" rx="4" fill="#c7d2fe" stroke="#818cf8" strokeWidth="1.5" opacity="0.9" />
      <text x="570" y="306" textAnchor="middle" fontSize="9" fill="#4338ca" fontFamily="Inter,sans-serif" fontWeight="600">Flyover</text>

      {/* Bus stand */}
      <rect x="265" y="240" width="50" height="30" rx="4" fill="#bfdbfe" stroke="#93c5fd" strokeWidth="1.5" opacity="0.9" />
      <text x="290" y="259" textAnchor="middle" fontSize="8" fill="#1e40af" fontFamily="Inter,sans-serif" fontWeight="600">Bus Stand</text>

      {/* Ward label */}
      <text x="390" y="145" textAnchor="middle" fontSize="13" fill="#1e40af" fontFamily="Inter,sans-serif" fontWeight="700" opacity="0.4">Ward 24 • Kuvempunagar</text>

      {/* Compass */}
      <g transform="translate(748,52)">
        <circle r="18" fill="white" stroke="#e2e8f0" strokeWidth="1.5" />
        <text y="-5" textAnchor="middle" fontSize="10" fill="#0f172a" fontFamily="Inter,sans-serif" fontWeight="700">N</text>
        <line x1="0" y1="-14" x2="0" y2="14" stroke="#94a3b8" strokeWidth="1" />
        <line x1="-14" y1="0" x2="14" y2="0" stroke="#94a3b8" strokeWidth="1" />
      </g>
    </>
  );
}

export default function WardMap({
  issues: propIssues,
  filter: propFilter,
  categoryFilter,
  wardFilter,
  onFilterChange,
  onPinClick,
  selectedPin: propSelectedPin,
  onClosePin,
  highlightedIssueId,
}: Props) {
  const { user } = useSession();
  const currentUserPhone = user?.mobile;
  const currentUserId = user?.mobile ? `cit_${user.mobile}` : undefined;
  const { issues: storeIssues, lastSubmittedIssueId } = useIssues();
  const [internalFilter, setInternalFilter] = useState("all");
  const [internalSelected, setInternalSelected] = useState<MapPinType | null>(null);

  const liveIssues = propIssues ?? storeIssues;
  const activeFilter = propFilter ?? internalFilter;
  const handleFilterChange = onFilterChange ?? setInternalFilter;
  const activeSelectedPin = propSelectedPin !== undefined ? propSelectedPin : internalSelected;
  const handleClosePin = onClosePin ?? (() => setInternalSelected(null));
  const handlePinClick = (issue: MapPinType) => {
    if (onPinClick) onPinClick(issue);
    else setInternalSelected(issue);
  };
  const activeHighlightId = highlightedIssueId ?? lastSubmittedIssueId;

  const svgRef = useRef<SVGSVGElement>(null);
  const filtered = useMemo(
    () =>
      getFilteredIssues(
        liveIssues,
        activeFilter,
        activeHighlightId,
        categoryFilter,
        wardFilter,
        currentUserPhone,
        currentUserId,
      ),
    [
      liveIssues,
      activeFilter,
      activeHighlightId,
      categoryFilter,
      wardFilter,
      currentUserPhone,
      currentUserId,
    ],
  );

  return (
    <div className="relative flex flex-col h-full min-h-[400px] bg-slate-100">
      {/* Filter pills */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex gap-1.5 flex-wrap justify-center px-4">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => handleFilterChange(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all border ${
              activeFilter === f.key
                ? "bg-[#0F172A] text-white border-transparent shadow-md"
                : "bg-white/90 text-slate-700 border-slate-200 hover:bg-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* SVG Map */}
      <svg
        ref={svgRef}
        viewBox="0 0 800 600"
        className="w-full flex-1"
        style={{ minHeight: "calc(100vh - 120px)" }}
        aria-label="Ward 24 Interactive Map"
      >
        <WardSVGBase />

        {/* Issue pins */}
        {filtered.map((issue) => {
          const statusCfg = STATUS_CONFIG[issue.status] ?? STATUS_CONFIG.submitted;
          const catCfg = CATEGORY_CONFIG[issue.category] ?? CATEGORY_CONFIG.pothole;
          const isSelected = activeSelectedPin?.id === issue.id;
          const isHighlighted = activeHighlightId === issue.id;
          const px = Number.isFinite(issue.x) ? issue.x : 400;
          const py = Number.isFinite(issue.y) ? issue.y : 300;

          return (
            <g
              key={issue.id}
              transform={`translate(${px},${py})`}
              onClick={() => handlePinClick(issue)}
              className="cursor-pointer"
              role="button"
              aria-label={`${issue.title} — ${statusCfg.label}`}
            >
              {/* Pulse ring for newly submitted, critical, or high severity */}
              {(isHighlighted || issue.severity === "critical" || issue.severity === "high") && (
                <circle r={isHighlighted ? 24 : 20} fill={isHighlighted ? "#10b981" : statusCfg.ring} opacity="0.15">
                  <animate attributeName="r" from="14" to={isHighlighted ? "32" : "26"} dur={isHighlighted ? "1.3s" : "2s"} repeatCount="indefinite" />
                  <animate attributeName="opacity" from={isHighlighted ? "0.5" : "0.3"} to="0" dur={isHighlighted ? "1.3s" : "2s"} repeatCount="indefinite" />
                </circle>
              )}
              {/* Outer ring */}
              <circle
                r={isSelected ? 16 : 14}
                fill="white"
                stroke={statusCfg.ring}
                strokeWidth={isSelected ? 3 : 2.5}
              />
              {/* Inner fill */}
              <circle r="10" fill={catCfg.bg} />
              {/* Category icon — rendered via foreignObject for React components */}
              <foreignObject x="-7" y="-7" width="14" height="14">
                <div
                  style={{
                    color: catCfg.color,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    height: "100%",
                  }}
                >
                  <PinIcon category={issue.category} />
                </div>
              </foreignObject>
              {/* Confirmation badge */}
              {issue.confirmations > 5 && (
                <g transform="translate(10,-10)">
                  <circle r="7" fill="#0f172a" />
                  <text x="0" y="4" textAnchor="middle" fontSize="7" fill="white" fontWeight="700" fontFamily="Inter,sans-serif">
                    {issue.confirmations}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Map Pin Preview Card */}
      <AnimatePresence>
        {activeSelectedPin && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-30"
          >
            {/* Photo */}
            <div className="relative h-32 bg-slate-200">
              <img
                src={activeSelectedPin.beforeImage}
                alt="Issue photo"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute bottom-2 left-3 right-10">
                <span className="text-white text-xs font-mono font-semibold">{activeSelectedPin.ticketId}</span>
              </div>
              <button
                onClick={handleClosePin}
                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors"
              >
                <X size={12} />
              </button>
            </div>

            <div className="p-3 space-y-2">
              {/* Category + severity */}
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{
                    color: CATEGORY_CONFIG[activeSelectedPin.category].color,
                    background: CATEGORY_CONFIG[activeSelectedPin.category].bg,
                  }}
                >
                  <PinIcon category={activeSelectedPin.category} />
                  {CATEGORY_CONFIG[activeSelectedPin.category].label}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-semibold"
                  style={{
                    color: SEVERITY_CONFIG[activeSelectedPin.severity].color,
                    background: SEVERITY_CONFIG[activeSelectedPin.severity].bg,
                  }}
                >
                  {SEVERITY_CONFIG[activeSelectedPin.severity].label}
                </span>
              </div>

              <p className="text-sm font-semibold text-slate-900 leading-tight">{activeSelectedPin.title}</p>
              <p className="text-xs text-slate-500">📍 {activeSelectedPin.landmark}</p>

              {/* Status */}
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-bold"
                  style={{
                    color: STATUS_CONFIG[activeSelectedPin.status].color,
                    background: STATUS_CONFIG[activeSelectedPin.status].bg,
                  }}
                >
                  {STATUS_CONFIG[activeSelectedPin.status].label}
                </span>
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <ThumbsUp size={11} /> {activeSelectedPin.confirmations} confirmations
                </span>
              </div>

              <button
                onClick={() => handlePinClick(activeSelectedPin)}
                className="w-full flex items-center justify-center gap-1.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <Eye size={13} /> View Details
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats bar */}
      <div className="absolute bottom-0 left-0 right-0 bg-white/80 backdrop-blur-sm border-t border-slate-200 px-4 py-2 flex items-center gap-4 text-xs text-slate-600 z-10">
        {[
          { color: "#dc2626", label: "Submitted" },
          { color: "#d97706", label: "Pending" },
          { color: "#2563eb", label: "In Progress" },
          { color: "#059669", label: "Resolved" },
        ].map(({ color, label }) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2" style={{ borderColor: color }} />
            {label}
          </span>
        ))}
        <span className="ml-auto font-semibold text-slate-700">
          {filtered.length} issue{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}
