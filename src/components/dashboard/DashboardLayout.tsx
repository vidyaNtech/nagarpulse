"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import DashboardHeader from "./DashboardHeader";
import RightPanel from "./RightPanel";
import ReportDrawer from "./ReportDrawer";
import ResolvedProofModal from "./ResolvedProofModal";
import MapFilterBar, { MapFilters } from "./MapFilterBar";
import TimeDemoBar from "@/components/TimeDemoBar";
import { MOCK_ISSUES, MapPin, CIVIC_SCORE, SEVERITY_POINTS } from "@/lib/mockData";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { useSession } from "@/lib/session";
import { useIssues } from "@/lib/issueStore";
import { applyTimeEscalations } from "@/lib/slaUtils";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center bg-slate-100 h-full">
      <div className="text-sm text-slate-500 animate-pulse">Loading map…</div>
    </div>
  ),
});

export interface FlyTarget { lat: number; lng: number; zoom: number; }

const DEFAULT_FILTERS: MapFilters = { status: "all", category: "", search: "", ward: "" };
const DEFAULT_PANEL_WIDTH = 420;
const MIN_PANEL_WIDTH = 320;
const MAX_PANEL_WIDTH_RATIO = 0.65;

export default function DashboardLayout() {
  const { user } = useSession();
  const router   = useRouter();
  const { issues, confirmIssue, submitNewIssue, citizenVerify } = useIssues();

  useEffect(() => {
    if (!user) router.replace("/");
  }, [user, router]);

  const [proofModalIssue, setProofModal] = useState<MapPin | null>(null);
  const [drawerOpen, setDrawerOpen]      = useState(false);
  const [filters, setFilters]            = useState<MapFilters>(DEFAULT_FILTERS);
  const [flyTarget, setFlyTarget]        = useState<FlyTarget | null>(null);
  const [mobileView, setMobileView]      = useState<"map" | "feed">("map");
  const [civicScore, setCivicScore]      = useState(CIVIC_SCORE.current);
  const [simOffset, setSimOffset]        = useState(0);

  // apply SLA time escalations for display only (read-only derived view)
  const displayIssues = applyTimeEscalations(issues, simOffset);

  const handleAdvance  = useCallback((ms: number) => setSimOffset((p) => p + ms), []);
  const handleResetSim = useCallback(() => setSimOffset(0), []);

  const initialFlyDone = useRef(false);
  useEffect(() => {
    if (!user || initialFlyDone.current) return;
    initialFlyDone.current = true;
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === user.districtId);
    if (dist) setFlyTarget({ lat: dist.lat, lng: dist.lng, zoom: dist.zoom });
  }, [user]);

  // Draggable resizer
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH);
  const [collapsed, setCollapsed]   = useState(false);
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const dragStartW = useRef(DEFAULT_PANEL_WIDTH);

  const handleResizerPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    isDragging.current = true;
    dragStartX.current = e.clientX;
    dragStartW.current = panelWidth;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  }, [panelWidth]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!isDragging.current) return;
      const delta = dragStartX.current - e.clientX;
      const maxW  = Math.floor(window.innerWidth * MAX_PANEL_WIDTH_RATIO);
      setPanelWidth(Math.min(maxW, Math.max(MIN_PANEL_WIDTH, dragStartW.current + delta)));
      if (collapsed) setCollapsed(false);
    };
    const onUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };
  }, [collapsed]);

  const handleResizerDoubleClick = useCallback(() => { setPanelWidth(DEFAULT_PANEL_WIDTH); setCollapsed(false); }, []);

  const handlePinClick = useCallback((issue: MapPin) => {
    if (issue.status === "resolved" || issue.status === "proof_uploaded") setProofModal(issue);
    setFlyTarget({ lat: issue.lat, lng: issue.lng, zoom: 16 });
  }, []);

  const handleConfirm = useCallback((id: string) => {
    confirmIssue(id);
    setCivicScore((s) => s + 10);
  }, [confirmIssue]);

  const handleNewIssue = useCallback((issue: MapPin) => {
    submitNewIssue(issue);
    setFlyTarget({ lat: issue.lat, lng: issue.lng, zoom: 16 });
    setCivicScore((s) => s + SEVERITY_POINTS[issue.severity]);
  }, [submitNewIssue]);

  const handleVerify = useCallback((id: string, reopen: boolean) => {
    citizenVerify(id, reopen, user?.name ?? "Citizen");
    setProofModal(null);
  }, [citizenVerify, user]);

  const handleDistrictFly = useCallback((districtId: string) => {
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    if (dist) setFlyTarget({ lat: dist.lat, lng: dist.lng, zoom: dist.zoom });
  }, []);

  const handleFilterWard = useCallback((wardName: string) => {
    setFilters((prev) => ({ ...prev, ward: wardName }));
  }, []);

  if (!user) return null;
  const effectivePanelWidth = collapsed ? 0 : panelWidth;

  return (
    <div className="flex flex-col overflow-hidden" style={{ height: "100dvh" }}>
      <DashboardHeader onReport={() => setDrawerOpen(true)} civicScore={civicScore} />
      {simOffset > 0 && (
        <TimeDemoBar simOffset={simOffset} onAdvance={handleAdvance} onReset={handleResetSim} />
      )}

      {/* Mobile toggle */}
      <div className="lg:hidden flex border-b border-slate-200 bg-white flex-shrink-0">
        {(["map", "feed"] as const).map((v) => (
          <button key={v} onClick={() => setMobileView(v)}
            className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${mobileView === v ? "text-emerald-700 border-b-2 border-emerald-600" : "text-slate-500"}`}>
            {v === "map" ? "🗺 Ward Map" : "📋 Feed & Reports"}
          </button>
        ))}
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Map pane */}
        <div className={`${mobileView === "map" ? "flex" : "hidden"} lg:flex flex-col flex-1 relative min-w-0 overflow-hidden`}>
          <div className="flex-shrink-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 shadow-sm px-3 py-2">
            <MapFilterBar filters={filters} onFiltersChange={setFilters} onDistrictChange={handleDistrictFly} />
          </div>
          <div className="flex-1 relative min-h-0">
            <LeafletMap issues={displayIssues} filters={filters} flyTarget={flyTarget} onPinClick={handlePinClick} />
          </div>
        </div>

        {/* Resizer */}
        <div onPointerDown={handleResizerPointerDown} onDoubleClick={handleResizerDoubleClick}
          className="hidden lg:flex flex-shrink-0 items-center justify-center w-2.5 relative z-10 group cursor-col-resize hover:bg-emerald-50 transition-colors"
          title="Drag to resize · Double-click to reset">
          <div className="w-1 h-10 rounded-full bg-slate-300 group-hover:bg-emerald-400 group-active:bg-emerald-500 transition-colors" />
        </div>

        {/* Right panel */}
        <div className={`${mobileView === "feed" ? "flex" : "hidden"} lg:flex flex-shrink-0 h-full overflow-hidden`}
          style={{ width: effectivePanelWidth }}>
          <RightPanel issues={displayIssues} civicScore={civicScore} filters={filters} simOffset={simOffset}
            onFiltersChange={setFilters} onConfirm={handleConfirm}
            onViewResolved={(iss) => setProofModal(iss)}
            onPinFocus={(issue) => setFlyTarget({ lat: issue.lat, lng: issue.lng, zoom: 16 })}
            collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)}
            panelWidth={panelWidth} onFilterWard={handleFilterWard} />
        </div>
      </div>

      <button onClick={() => setDrawerOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-emerald-600 text-white shadow-xl flex items-center justify-center hover:bg-emerald-700 transition-colors text-2xl font-light"
        aria-label="Report Civic Issue">+</button>

      <AnimatePresence>
        {drawerOpen && (
          <ReportDrawer existingIssues={displayIssues} onConfirm={handleConfirm} onClose={() => setDrawerOpen(false)}
            onSubmit={(issue) => { handleNewIssue(issue); setDrawerOpen(false); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {proofModalIssue && (
          <ResolvedProofModal issue={proofModalIssue} onClose={() => setProofModal(null)} onVerify={handleVerify} />
        )}
      </AnimatePresence>
    </div>
  );
}
