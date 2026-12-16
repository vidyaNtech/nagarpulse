"use client";
import { useState, useMemo, useRef } from "react";
import {
  Box, RotateCcw, Layers, ShieldCheck, AlertTriangle, TrendingUp, Move3d,
} from "lucide-react";
import { MapPin } from "@/lib/mockData";
import { getSlaInfo } from "@/lib/slaUtils";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  issues: MapPin[];
  authorityDistrictId?: string;
  authorityDistrictName: string;
  simOffset?: number;
  onFilterTriage?: (statusKey: string) => void;
}

interface BarSpec {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
  frontColor: string;
  topColor: string;
  sideColor: string;
  budgetInr?: number;
}

interface PillarProps {
  heightPx: number;
  widthPx: number;
  depthPx: number;
  frontColor: string;
  topColor: string;
  sideColor: string;
  label?: string;
  dimmed?: boolean;
}

function IsometricPillar({
  heightPx,
  widthPx,
  depthPx,
  frontColor,
  topColor,
  sideColor,
  dimmed = false,
}: PillarProps) {
  const h = Math.max(8, heightPx);
  const halfW = widthPx / 2;
  const halfD = depthPx / 2;

  return (
    <div
      className="relative transition-all duration-500 ease-out"
      style={{
        width: widthPx,
        height: h,
        transformStyle: "preserve-3d",
        opacity: dimmed ? 0.45 : 1,
      }}
    >
      {/* Front Face */}
      <div
        className="absolute inset-0 rounded-t-[3px] border border-white/25 flex items-end justify-center pb-1"
        style={{
          background: frontColor,
          transform: `translateZ(${halfD}px)`,
        }}
      />
      {/* Back Face */}
      <div
        className="absolute inset-0"
        style={{
          background: sideColor,
          transform: `rotateY(180deg) translateZ(${halfD}px)`,
        }}
      />
      {/* Right Side Face */}
      <div
        className="absolute top-0 bottom-0"
        style={{
          width: depthPx,
          left: widthPx - halfD,
          background: sideColor,
          transform: `rotateY(90deg) translateZ(${halfW - halfD + halfD}px)`,
        }}
      />
      {/* Left Side Face */}
      <div
        className="absolute top-0 bottom-0"
        style={{
          width: depthPx,
          left: -halfD,
          background: frontColor,
          filter: "brightness(0.85)",
          transform: `rotateY(-90deg) translateZ(${halfD}px)`,
        }}
      />
      {/* Top Cap */}
      <div
        className="absolute left-0 right-0 border border-white/40"
        style={{
          height: depthPx,
          top: -halfD,
          background: topColor,
          transform: `rotateX(90deg) translateZ(${halfD}px)`,
        }}
      />
    </div>
  );
}

const FEATURED_DISTRICTS: { id: string; label: string; aliases: string[] }[] = [
  { id: "bengaluru_urban", label: "Bengaluru Urban", aliases: ["Bengaluru Urban", "Bengaluru"] },
  { id: "mysuru",          label: "Mysuru",          aliases: ["Mysuru", "Mysore"] },
  { id: "shivamogga",      label: "Shivamogga",      aliases: ["Shivamogga", "Shimoga"] },
  { id: "dakshina_kannada",label: "Mangaluru",       aliases: ["Dakshina Kannada", "Mangaluru"] },
  { id: "dharwad",         label: "Hubballi-Dharwad",aliases: ["Dharwad", "Hubballi-Dharwad", "Hubballi"] },
  { id: "belagavi",        label: "Belagavi",        aliases: ["Belagavi", "Belgaum"] },
];

const ANALYTICS_I18N: Record<"en" | "kn" | "hi", Record<string, string>> = {
  en: {
    header: "Dual Interactive 3D Governance Analytics",
    liveSynced: "Live Synced",
    ticketsUnit: "Tickets",
    dragHint: "Drag either 3D stage to orbit perspective · Hover pillars for real-time metrics",
    iso: "Isometric",
    top: "Top-Angle",
    front: "Front",
    reset: "Reset",
    chart1Badge: "Chart 1 · Jurisdiction Focus",
    chart1Title: "District — 7-Stage Status 3D Breakdown",
    districtTickets: "District Tickets",
    hoverInspectHint: "Hover or click any 3D pillar to inspect & jump to Triage",
    estPrefix: "Est.",
    chart2Badge: "Chart 2 · Statewide Benchmarking",
    chart2Title: "All-Districts 3D Comparison (Resolved vs Pending vs Overdue)",
    grouped: "Grouped",
    stacked: "Stacked",
    liveAcross: "Live across Bengaluru, Mysuru, Shivamogga, Mangaluru, Hubballi-Dharwad & Belagavi",
    resolvedWord: "Resolved",
    activeWord: "Pending / Active",
    overdueWord: "Overdue SLA",
    totalWord: "total",
    autoUpdates: "Auto-updates on every ticket transition",
  },
  kn: {
    header: "ದ್ವಿ-ಸಂವಾದಾತ್ಮಕ 3D ಆಡಳಿತ ವಿಶ್ಲೇಷಣೆ",
    liveSynced: "ನೇರ ಸಿಂಕ್",
    ticketsUnit: "ಟಿಕೆಟ್‌ಗಳು",
    dragHint: "ದೃಷ್ಟಿಕೋನ ಬದಲಾಯಿಸಲು 3D ವೇದಿಕೆಯನ್ನು ಎಳೆಯಿರಿ · ನೇರ ಅಂಕಿಅಂಶಗಳಿಗಾಗಿ ಸ್ತಂಭಗಳ ಮೇಲೆ ಹೋವರ್ ಮಾಡಿ",
    iso: "ಐಸೋಮೆಟ್ರಿಕ್",
    top: "ಮೇಲ್ನೋಟ",
    front: "ಮುಂಭಾಗ",
    reset: "ಮರುಹೊಂದಿಸಿ",
    chart1Badge: "ಚಾರ್ಟ್ 1 · ಜಿಲ್ಲಾ ವ್ಯಾಪ್ತಿ",
    chart1Title: "ಜಿಲ್ಲೆ — 7-ಹಂತದ ಸ್ಥಿತಿ 3D ವಿವರಣೆ",
    districtTickets: "ಜಿಲ್ಲಾ ಟಿಕೆಟ್‌ಗಳು",
    hoverInspectHint: "ಪರಿಶೀಲಿಸಲು ಮತ್ತು ಟ್ರಯಾಜ್‌ಗೆ ತೆರಳಲು ಯಾವುದೇ 3D ಸ್ತಂಭವನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ",
    estPrefix: "ಅಂದಾಜು",
    chart2Badge: "ಚಾರ್ಟ್ 2 · ರಾಜ್ಯಾದ್ಯಂತ ಹೋಲಿಕೆ",
    chart2Title: "ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳ 3D ಹೋಲಿಕೆ (ಪರಿಹರಿಸಿದ vs ಬಾಕಿ vs ಮೀರಿದ SLA)",
    grouped: "ಗುಂಪು",
    stacked: "ಸಂಚಿತ",
    liveAcross: "ಬೆಂಗಳೂರು, ಮೈಸೂರು, ಶಿವಮೊಗ್ಗ, ಮಂಗಳೂರು, ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ ಮತ್ತು ಬೆಳಗಾವಿ ನೇರ ಡೇಟಾ",
    resolvedWord: "ಪರಿಹರಿಸಲಾಗಿದೆ",
    activeWord: "ಬಾಕಿ / ಪ್ರಗತಿಯಲ್ಲಿದೆ",
    overdueWord: "SLA ಮೀರಿದೆ",
    totalWord: "ಒಟ್ಟು",
    autoUpdates: "ಪ್ರತಿ ಟಿಕೆಟ್ ಬದಲಾವಣೆಯಲ್ಲಿ ಸ್ವಯಂ-ನವೀಕರಣಗೊಳ್ಳುತ್ತದೆ",
  },
  hi: {
    header: "दोहरा इंटरैक्टिव 3D शासन विश्लेषण",
    liveSynced: "लाइव सिंक",
    ticketsUnit: "टिकट",
    dragHint: "कोण बदलने के लिए 3D स्टेज खींचें · लाइव आंकड़ों के लिए स्तंभों पर होवर करें",
    iso: "आइसोमेट्रिक",
    top: "शीर्ष-कोण",
    front: "सामने",
    reset: "रीसेट",
    chart1Badge: "चार्ट 1 · क्षेत्राधिकार फोकस",
    chart1Title: "ज़िला — 7-चरण स्थिति 3D विवरण",
    districtTickets: "ज़िला टिकट",
    hoverInspectHint: "जांचने और ट्राइएज पर जाने के लिए किसी भी 3D स्तंभ पर क्लिक करें",
    estPrefix: "अनुमानित",
    chart2Badge: "चार्ट 2 · राज्यव्यापी तुलना",
    chart2Title: "सभी ज़िलों की 3D तुलना (निस्तारित vs लंबित vs अतिदेय SLA)",
    grouped: "समूहीकृत",
    stacked: "स्टैक्ड",
    liveAcross: "बेंगलुरु, मैसूरु, शिवमोग्गा, मंगलुरु, हुबली-धारवाड़ और बेलगावी से लाइव",
    resolvedWord: "निस्तारित",
    activeWord: "लंबित / सक्रिय",
    overdueWord: "अतिदेय SLA",
    totalWord: "कुल",
    autoUpdates: "प्रत्येक टिकट बदलाव पर स्वतः अपडेट होता है",
  },
};

export default function Governance3DAnalytics({
  issues,
  authorityDistrictId,
  authorityDistrictName,
  simOffset = 0,
  onFilterTriage,
}: Props) {
  const { lang, statusLabel, slaLabel } = useLanguage();
  const a11y = ANALYTICS_I18N[lang] ?? ANALYTICS_I18N.en;
  // Interactive 3D camera rotation (drag to orbit)
  const [rotX, setRotX] = useState(22);
  const [rotY, setRotY] = useState(-24);
  const dragging = useRef(false);
  const lastPtr = useRef({ x: 0, y: 0 });

  const [hoveredStatus, setHoveredStatus] = useState<BarSpec | null>(null);
  const [hoveredDistrict, setHoveredDistrict] = useState<{
    name: string;
    resolved: number;
    pending: number;
    overdue: number;
    total: number;
    ratePct: number;
  } | null>(null);
  const [districtChartMode, setDistrictChartMode] = useState<"grouped" | "stacked">("grouped");

  const startDrag = (e: React.PointerEvent) => {
    dragging.current = true;
    lastPtr.current = { x: e.clientX, y: e.clientY };
  };
  const onDrag = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPtr.current.x;
    const dy = e.clientY - lastPtr.current.y;
    lastPtr.current = { x: e.clientX, y: e.clientY };
    setRotY((y) => Math.max(-55, Math.min(55, y + dx * 0.35)));
    setRotX((x) => Math.max(8, Math.min(45, x - dy * 0.28)));
  };
  const endDrag = () => {
    dragging.current = false;
  };

  // ── Chart 1: Logged-in Authority's own District 7-State 3D Breakdown ──
  const myDistrictIssues = useMemo(
    () =>
      authorityDistrictId
        ? issues.filter((i) => i.districtId === authorityDistrictId)
        : issues,
    [issues, authorityDistrictId],
  );

  const statusBars: BarSpec[] = useMemo(() => {
    const sumCost = (arr: MapPin[]) =>
      arr.reduce((s, i) => s + (i.aiAnalysis?.estimatedTotalCostInr ?? 0), 0);

    const submitted = myDistrictIssues.filter((i) => i.status === "submitted");
    const assigned = myDistrictIssues.filter(
      (i) => i.status === "assigned" || i.status === "under_inspection",
    );
    const inProgress = myDistrictIssues.filter(
      (i) => i.status === "work_in_progress" || i.status === "reopened",
    );
    const authCheck = myDistrictIssues.filter((i) => i.status === "proof_uploaded");
    const citizenSign = myDistrictIssues.filter((i) => i.status === "pending_approval");
    const overdue = myDistrictIssues.filter((i) => {
      const s = getSlaInfo(i, simOffset);
      return s && s.status === "breached";
    });
    const resolved = myDistrictIssues.filter((i) => i.status === "resolved");

    return [
      {
        key: "submitted",
        label: statusLabel("submitted"),
        shortLabel: statusLabel("submitted").slice(0, 7),
        value: submitted.length,
        budgetInr: sumCost(submitted),
        frontColor: "linear-gradient(180deg,#ef4444,#b91c1c)",
        topColor: "#fca5a5",
        sideColor: "#991b1b",
      },
      {
        key: "assigned",
        label: statusLabel("assigned"),
        shortLabel: statusLabel("assigned").slice(0, 7),
        value: assigned.length,
        budgetInr: sumCost(assigned),
        frontColor: "linear-gradient(180deg,#8b5cf6,#6d28d9)",
        topColor: "#c4b5fd",
        sideColor: "#5b21b6",
      },
      {
        key: "work_in_progress",
        label: statusLabel("work_in_progress"),
        shortLabel: statusLabel("work_in_progress").slice(0, 7),
        value: inProgress.length,
        budgetInr: sumCost(inProgress),
        frontColor: "linear-gradient(180deg,#3b82f6,#1d4ed8)",
        topColor: "#93c5fd",
        sideColor: "#1e40af",
      },
      {
        key: "proof_uploaded",
        label: statusLabel("proof_uploaded"),
        shortLabel: statusLabel("proof_uploaded").slice(0, 7),
        value: authCheck.length,
        budgetInr: sumCost(authCheck),
        frontColor: "linear-gradient(180deg,#06b6d4,#0e7490)",
        topColor: "#67e8f9",
        sideColor: "#155e75",
      },
      {
        key: "pending_approval",
        label: statusLabel("pending_approval"),
        shortLabel: statusLabel("pending_approval").slice(0, 7),
        value: citizenSign.length,
        budgetInr: sumCost(citizenSign),
        frontColor: "linear-gradient(180deg,#a855f7,#7e22ce)",
        topColor: "#d8b4fe",
        sideColor: "#6b21a8",
      },
      {
        key: "at_risk",
        label: slaLabel("breached"),
        shortLabel: slaLabel("breached").slice(0, 7),
        value: overdue.length,
        budgetInr: sumCost(overdue),
        frontColor: "linear-gradient(180deg,#f59e0b,#b45309)",
        topColor: "#fcd34d",
        sideColor: "#92400e",
      },
      {
        key: "resolved",
        label: statusLabel("resolved"),
        shortLabel: statusLabel("resolved").slice(0, 7),
        value: resolved.length,
        budgetInr: sumCost(resolved),
        frontColor: "linear-gradient(180deg,#10b981,#047857)",
        topColor: "#6ee7b7",
        sideColor: "#065f46",
      },
    ];
  }, [myDistrictIssues, simOffset, statusLabel, slaLabel]);

  const maxStatusCount = Math.max(1, ...statusBars.map((b) => b.value));

  // ── Chart 2: All-Districts Governance 3D Comparison ──
  const districtStats = useMemo(() => {
    return FEATURED_DISTRICTS.map((dist) => {
      const distIssues = issues.filter(
        (i) =>
          i.districtId === dist.id ||
          dist.aliases.some((a) => (i.districtName ?? "").toLowerCase() === a.toLowerCase()),
      );
      const resolved = distIssues.filter((i) => i.status === "resolved").length;
      const overdue = distIssues.filter((i) => {
        const s = getSlaInfo(i, simOffset);
        return s && s.status === "breached";
      }).length;
      const pending = Math.max(0, distIssues.length - resolved - overdue);
      const total = distIssues.length;
      const ratePct = total > 0 ? Math.round((resolved / total) * 100) : 0;
      return {
        id: dist.id,
        name: dist.label,
        resolved,
        pending,
        overdue,
        total,
        ratePct,
      };
    });
  }, [issues, simOffset]);

  const maxDistrictCount = Math.max(
    1,
    ...districtStats.map((d) =>
      districtChartMode === "stacked"
        ? d.resolved + d.pending + d.overdue
        : Math.max(d.resolved, d.pending, d.overdue),
    ),
  );

  return (
    <div
      className="flex-1 overflow-y-auto p-4 space-y-5 bg-slate-50 select-none"
      onPointerMove={onDrag}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
    >
      {/* Interactive 3D Controls Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Box size={17} className="text-indigo-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              {a11y.header}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {a11y.liveSynced} ({issues.length} {a11y.ticketsUnit})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <Move3d size={12} className="text-indigo-500" />
            {a11y.dragHint}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { label: a11y.iso, x: 22, y: -24 },
            { label: a11y.top, x: 38, y: -12 },
            { label: a11y.front, x: 10, y: 0 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setRotX(preset.x);
                setRotY(preset.y);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition-colors"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setRotX(22);
              setRotY(-24);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw size={11} /> {a11y.reset}
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* ── CHART 1: My District Status 3D Breakdown ── */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600">
                {a11y.chart1Badge}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">
                {authorityDistrictName} {a11y.chart1Title}
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
              {myDistrictIssues.length} {a11y.districtTickets}
            </span>
          </div>

          {/* 3D Stage */}
          <div
            onPointerDown={startDrag}
            className="relative h-80 bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 flex flex-col items-center justify-end pb-10 cursor-grab active:cursor-grabbing overflow-hidden"
            style={{ perspective: "950px" }}
          >
            {/* Interactive Tooltip Overlay */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-20">
              {hoveredStatus ? (
                <div className="bg-white/95 backdrop-blur-md text-slate-900 rounded-xl px-3.5 py-2 shadow-xl border border-indigo-200 flex items-center gap-3 text-xs">
                  <div>
                    <p className="font-extrabold text-slate-900">{hoveredStatus.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {myDistrictIssues.length > 0
                        ? `${Math.round((hoveredStatus.value / myDistrictIssues.length) * 100)}% (${authorityDistrictName})`
                        : "0%"}
                      {hoveredStatus.budgetInr ? ` · ${a11y.estPrefix} ₹${hoveredStatus.budgetInr.toLocaleString("en-IN")}` : ""}
                    </p>
                  </div>
                  <span className="text-lg font-black text-indigo-700 tabular-nums">
                    {hoveredStatus.value}
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-300/80 bg-white/10 px-3 py-1 rounded-full border border-white/10">
                  {a11y.hoverInspectHint}
                </span>
              )}
            </div>

            {/* 3D Floor + Bars */}
            <div
              className="relative flex items-end justify-center gap-3 sm:gap-5 px-4 pt-12 pb-3 transition-transform duration-150"
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
              }}
            >
              {/* Grid Base Plate */}
              <div
                className="absolute -bottom-2 -left-6 -right-6 h-24 rounded-2xl border border-indigo-400/30 bg-indigo-500/10"
                style={{
                  transform: "rotateX(90deg) translateZ(-12px)",
                }}
              />

              {statusBars.map((bar) => {
                const heightPx = Math.round((bar.value / maxStatusCount) * 155) + 12;
                const isHov = hoveredStatus?.key === bar.key;
                return (
                  <button
                    key={bar.key}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(bar)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() => onFilterTriage?.(bar.key)}
                    className="group relative flex flex-col items-center focus:outline-none"
                    style={{ transformStyle: "preserve-3d" }}
                    title={`${bar.label}: ${bar.value}`}
                  >
                    <span className="mb-2 text-xs font-black text-white tabular-nums drop-shadow">
                      {bar.value}
                    </span>
                    <IsometricPillar
                      heightPx={heightPx}
                      widthPx={28}
                      depthPx={20}
                      frontColor={bar.frontColor}
                      topColor={bar.topColor}
                      sideColor={bar.sideColor}
                      dimmed={hoveredStatus !== null && !isHov}
                    />
                    <span className="mt-3 text-[10px] font-bold text-slate-200 whitespace-nowrap">
                      {bar.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend Strip */}
          <div className="p-3 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2 text-[11px]">
            {statusBars.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => onFilterTriage?.(b.key)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-indigo-300 font-semibold text-slate-700 transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: b.topColor }} />
                {b.label}: <strong>{b.value}</strong>
              </button>
            ))}
          </div>
        </div>

        {/* ── CHART 2: All-Districts Governance 3D Comparison ── */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600">
                {a11y.chart2Badge}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">
                {a11y.chart2Title}
              </h3>
            </div>
            <div className="flex bg-slate-100 rounded-lg p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setDistrictChartMode("grouped")}
                className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 ${
                  districtChartMode === "grouped" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                <TrendingUp size={11} /> {a11y.grouped}
              </button>
              <button
                type="button"
                onClick={() => setDistrictChartMode("stacked")}
                className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 ${
                  districtChartMode === "stacked" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                <Layers size={11} /> {a11y.stacked}
              </button>
            </div>
          </div>

          {/* 3D Stage */}
          <div
            onPointerDown={startDrag}
            className="relative h-80 bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 flex flex-col items-center justify-end pb-10 cursor-grab active:cursor-grabbing overflow-hidden"
            style={{ perspective: "950px" }}
          >
            {/* Interactive Tooltip */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-20">
              {hoveredDistrict ? (
                <div className="bg-white/95 backdrop-blur-md text-slate-900 rounded-xl px-3.5 py-2 shadow-xl border border-emerald-200 flex items-center gap-3 text-xs">
                  <div>
                    <p className="font-extrabold text-slate-900">
                      {hoveredDistrict.name} ({hoveredDistrict.total} {a11y.totalWord})
                    </p>
                    <p className="text-[11px] text-slate-600 flex items-center gap-2 mt-0.5">
                      <span className="text-emerald-700 font-bold">✓ {hoveredDistrict.resolved} {a11y.resolvedWord}</span>
                      <span className="text-sky-700 font-bold">⏳ {hoveredDistrict.pending} {a11y.activeWord}</span>
                      <span className="text-red-600 font-bold">⚠ {hoveredDistrict.overdue} {a11y.overdueWord}</span>
                    </p>
                  </div>
                  <span className="text-sm font-black text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg">
                    {hoveredDistrict.ratePct}%
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-300/80 bg-white/10 px-3 py-1 rounded-full border border-white/10">
                  {a11y.liveAcross}
                </span>
              )}
            </div>

            <div
              className="relative flex items-end justify-center gap-4 sm:gap-5 px-3 pt-12 pb-3 transition-transform duration-150"
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
              }}
            >
              {/* Grid Base Plate */}
              <div
                className="absolute -bottom-2 -left-6 -right-6 h-24 rounded-2xl border border-emerald-400/30 bg-emerald-500/10"
                style={{
                  transform: "rotateX(90deg) translateZ(-12px)",
                }}
              />

              {districtStats.map((d) => {
                const isHov = hoveredDistrict?.name === d.name;
                const dimmed = hoveredDistrict !== null && !isHov;
                const resH = Math.round((d.resolved / maxDistrictCount) * 145) + (d.resolved > 0 ? 12 : 4);
                const penH = Math.round((d.pending / maxDistrictCount) * 145) + (d.pending > 0 ? 12 : 4);
                const ovdH = Math.round((d.overdue / maxDistrictCount) * 145) + (d.overdue > 0 ? 12 : 4);

                return (
                  <div
                    key={d.id}
                    onMouseEnter={() => setHoveredDistrict(d)}
                    onMouseLeave={() => setHoveredDistrict(null)}
                    className="flex flex-col items-center cursor-pointer"
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    <span className="mb-1.5 text-[10px] font-black text-emerald-300 tabular-nums">
                      {d.resolved}/{d.total}
                    </span>

                    {districtChartMode === "grouped" ? (
                      <div className="flex items-end gap-1" style={{ transformStyle: "preserve-3d" }}>
                        <IsometricPillar
                          heightPx={resH}
                          widthPx={13}
                          depthPx={12}
                          frontColor="linear-gradient(180deg,#10b981,#047857)"
                          topColor="#6ee7b7"
                          sideColor="#065f46"
                          dimmed={dimmed}
                        />
                        <IsometricPillar
                          heightPx={penH}
                          widthPx={13}
                          depthPx={12}
                          frontColor="linear-gradient(180deg,#38bdf8,#0369a1)"
                          topColor="#bae6fd"
                          sideColor="#075985"
                          dimmed={dimmed}
                        />
                        <IsometricPillar
                          heightPx={ovdH}
                          widthPx={13}
                          depthPx={12}
                          frontColor="linear-gradient(180deg,#ef4444,#b91c1c)"
                          topColor="#fca5a5"
                          sideColor="#991b1b"
                          dimmed={dimmed}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col-reverse items-center" style={{ transformStyle: "preserve-3d" }}>
                        <IsometricPillar
                          heightPx={resH}
                          widthPx={26}
                          depthPx={18}
                          frontColor="linear-gradient(180deg,#10b981,#047857)"
                          topColor="#6ee7b7"
                          sideColor="#065f46"
                          dimmed={dimmed}
                        />
                        {d.pending > 0 && (
                          <IsometricPillar
                            heightPx={penH}
                            widthPx={26}
                            depthPx={18}
                            frontColor="linear-gradient(180deg,#38bdf8,#0369a1)"
                            topColor="#bae6fd"
                            sideColor="#075985"
                            dimmed={dimmed}
                          />
                        )}
                        {d.overdue > 0 && (
                          <IsometricPillar
                            heightPx={ovdH}
                            widthPx={26}
                            depthPx={18}
                            frontColor="linear-gradient(180deg,#ef4444,#b91c1c)"
                            topColor="#fca5a5"
                            sideColor="#991b1b"
                            dimmed={dimmed}
                          />
                        )}
                      </div>
                    )}

                    <span className="mt-3 text-[10px] font-bold text-slate-200 whitespace-nowrap">
                      {d.name.split(" ")[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Series Legend */}
          <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[11px]">
            <div className="flex items-center gap-3 font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-emerald-600" /> {a11y.resolvedWord}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers size={12} className="text-sky-600" /> {a11y.activeWord}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle size={12} className="text-red-600" /> {a11y.overdueWord}
              </span>
            </div>
            <span className="text-slate-400 font-medium">{a11y.autoUpdates}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
