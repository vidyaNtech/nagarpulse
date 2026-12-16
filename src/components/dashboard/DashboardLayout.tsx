"use client";
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import DashboardHeader from "./DashboardHeader";
import RightPanel from "./RightPanel";
import ReportDrawer from "./ReportDrawer";
import ResolvedProofModal from "./ResolvedProofModal";
import CitizenProfileModal from "./CitizenProfileModal";
import MapFilterBar, { MapFilters } from "./MapFilterBar";
import TimeDemoBar from "@/components/TimeDemoBar";
import { MapPin } from "@/lib/mockData";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { CATEGORY_CONFIG, STATUS_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { useSession } from "@/lib/session";
import { useIssues } from "@/lib/issueStore";
import { useLanguage } from "@/lib/languageStore";
import { applyTimeEscalations } from "@/lib/slaUtils";
import { computeCitizenImpact, isIssueOwnedByUser, normalizeOwnerKey } from "@/lib/civicScore";
import {
  DEFAULT_FILTERS,
  filterIssues,
  ensureIssueVisibleInFilters,
  getDistrictIdForWard,
} from "@/lib/issueFilters";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center bg-slate-100 h-full">
      <div className="text-sm text-slate-500 animate-pulse">Loading map…</div>
    </div>
  ),
});

export interface FlyTarget { lat: number; lng: number; zoom: number; key?: number; }

const DEFAULT_PANEL_WIDTH = 420;
const MIN_PANEL_WIDTH = 320;
const MAX_PANEL_WIDTH_RATIO = 0.65;

export default function DashboardLayout() {
  const { user, isHydrated, logout } = useSession();
  const { t, catLabel, statusLabel, sevLabel } = useLanguage();
  const router   = useRouter();
  const {
    issues,
    lastSubmittedIssueId,
    confirmIssue,
    getUserConfirmedIds,
    addComment,
    submitNewIssue,
    deleteIssue,
    citizenVerify,
    ensureCitySeedIssues,
  } = useIssues();

  useEffect(() => {
    if (!isHydrated) return;
    if (!user) router.replace("/");
  }, [isHydrated, user, router]);

  const ownerKey = normalizeOwnerKey(user?.mobile);
  const currentUserPhone = ownerKey || undefined;
  const currentUserId = ownerKey ? `cit_${ownerKey}` : undefined;

  const [proofModalIssue, setProofModal] = useState<MapPin | null>(null);
  const [focusCommentOnOpen, setFocusCommentOnOpen] = useState(false);
  const [previewIssue, setPreviewIssue]  = useState<MapPin | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen]      = useState(false);
  const [profileOpen, setProfileOpen]    = useState(false);
  const [hypeToast, setHypeToast]        = useState<string | null>(null);
  const [scopeFilter, setScopeFilter]    = useState<"ward" | "district" | "all">("ward");
  const [filters, setFilters]            = useState<MapFilters>(() => ({
    ...DEFAULT_FILTERS,
    districtId: user?.districtId || "mysuru",
  }));

  useEffect(() => {
    if (user?.districtId) {
      setFilters((prev) =>
        prev.districtId === user.districtId ? prev : { ...prev, districtId: user.districtId, ward: "" },
      );
    }
  }, [user?.mobile, user?.districtId]);
  const [flyTarget, setFlyTarget]        = useState<FlyTarget | null>(null);
  const [mobileView, setMobileView]      = useState<"map" | "feed">("map");
  const [simOffset, setSimOffset]        = useState(0);

  // apply SLA time escalations for display only (read-only derived view)
  const displayIssues = useMemo(
    () => applyTimeEscalations(issues, simOffset),
    [issues, simOffset],
  );

  // Dynamic per-user Civic Impact score computed from live shared state
  const confirmedByMeIds = getUserConfirmedIds(currentUserPhone);
  const impactSummary = useMemo(
    () =>
      computeCitizenImpact(
        displayIssues,
        currentUserPhone,
        currentUserId,
        confirmedByMeIds.length,
      ),
    [displayIssues, currentUserPhone, currentUserId, confirmedByMeIds.length],
  );
  const civicScore = impactSummary.score;

  // Active city baseline (used for X / Y totals in both top bar and side panel)
  const cityIssues = useMemo(
    () =>
      filters.districtId
        ? displayIssues.filter((i) => i.districtId === filters.districtId)
        : displayIssues,
    [displayIssues, filters.districtId],
  );

  // Single Source of Truth: exact same filteredIssues array passed to Map, Ward Feed & My Reports
  const filteredIssues = useMemo(
    () =>
      filterIssues(displayIssues, filters, {
        currentUserPhone,
        currentUserId,
      }),
    [displayIssues, filters, currentUserPhone, currentUserId],
  );

  const activeHighlightId = selectedIssueId ?? lastSubmittedIssueId;

  // ── Scope filter (My Ward / My District / All Karnataka) ──────────────────
  const scopedIssues = useMemo(() => {
    if (scopeFilter === "ward") {
      return filteredIssues.filter(
        (i) => i.districtId === user?.districtId && (i.wardId === user?.wardId || i.wardName === user?.wardName),
      );
    }
    if (scopeFilter === "district") {
      return filteredIssues.filter((i) => i.districtId === user?.districtId);
    }
    return filteredIssues; // "all"
  }, [filteredIssues, scopeFilter, user?.districtId, user?.wardId, user?.wardName]);

  const wardCount     = useMemo(
    () => filteredIssues.filter((i) => i.districtId === user?.districtId && (i.wardId === user?.wardId || i.wardName === user?.wardName)).length,
    [filteredIssues, user?.districtId, user?.wardId, user?.wardName],
  );
  const districtCount = useMemo(
    () => filteredIssues.filter((i) => i.districtId === user?.districtId).length,
    [filteredIssues, user?.districtId],
  );
  const allCount = filteredIssues.length;

  const handleAdvance  = useCallback((ms: number) => setSimOffset((p) => p + ms), []);
  const handleResetSim = useCallback(() => setSimOffset(0), []);

  const initialFlyDone = useRef(false);
  useEffect(() => {
    if (!user || initialFlyDone.current) return;
    initialFlyDone.current = true;
    ensureCitySeedIssues(user.districtId, user.wardId, user.wardName, user.districtName);
    setFilters((prev) => ({
      ...prev,
      districtId: user.districtId || "mysuru",
      ward: "",
    }));
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === user.districtId);
    if (dist) setFlyTarget({ lat: dist.lat, lng: dist.lng, zoom: dist.zoom, key: Date.now() });
  }, [user, ensureCitySeedIssues]);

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
    // Two-way sync: highlight corresponding side card + show preview without mutating filters
    setSelectedIssueId(issue.id);
    setPreviewIssue(issue);
    setFlyTarget({ lat: issue.lat, lng: issue.lng, zoom: 16, key: Date.now() });
  }, []);

  const handlePinFocus = useCallback((issue: MapPin) => {
    // Auto-switch city if needed, clear conflicting filters, open preview, and fly to exact pin
    setFilters((prev) => ensureIssueVisibleInFilters(prev, issue));
    setSelectedIssueId(issue.id);
    setPreviewIssue(issue);
    setMobileView("map");
    setFlyTarget({ lat: issue.lat, lng: issue.lng, zoom: 16, key: Date.now() });
  }, []);

  const handleConfirm = useCallback((id: string, hypedIssue?: MapPin) => {
    const alreadyHyped = currentUserPhone
      ? getUserConfirmedIds(currentUserPhone).includes(id)
      : false;
    confirmIssue(id, currentUserPhone);
    if (hypedIssue) {
      setFilters((prev) => ensureIssueVisibleInFilters(prev, hypedIssue));
      setSelectedIssueId(hypedIssue.id);
      setFlyTarget({ lat: hypedIssue.lat, lng: hypedIssue.lng, zoom: 16, key: Date.now() });
      setHypeToast(
        alreadyHyped
          ? `Already hyped ${hypedIssue.ticketId} — zoomed to existing report`
          : `🔥 Hyped ${hypedIssue.ticketId}! +5 Civic Points awarded`,
      );
      setTimeout(() => setHypeToast(null), 4000);
    }
  }, [confirmIssue, currentUserPhone, getUserConfirmedIds]);

  const handleOpenExistingFromDuplicate = useCallback((iss: MapPin) => {
    setDrawerOpen(false);
    setFilters((prev) => ensureIssueVisibleInFilters(prev, iss));
    setSelectedIssueId(iss.id);
    setPreviewIssue(null);
    setFocusCommentOnOpen(true);
    setProofModal(iss);
    setFlyTarget({ lat: iss.lat, lng: iss.lng, zoom: 16, key: Date.now() });
  }, []);

  const handleAddComment = useCallback((id: string, text: string) => {
    addComment(id, user?.name ?? "Citizen", user?.mobile, text);
  }, [addComment, user?.name, user?.mobile]);

  const handleDeleteIssue = useCallback((id: string) => {
    const ok = deleteIssue(id, currentUserPhone, currentUserId);
    if (ok) {
      if (selectedIssueId === id) setSelectedIssueId(null);
      if (previewIssue?.id === id) setPreviewIssue(null);
      if (proofModalIssue?.id === id) setProofModal(null);
      setHypeToast("Report deleted from map and Authority queue.");
      setTimeout(() => setHypeToast(null), 3500);
    }
  }, [deleteIssue, currentUserPhone, currentUserId, selectedIssueId, previewIssue?.id, proofModalIssue?.id]);

  const handleNewIssue = useCallback((issue: MapPin) => {
    const saved = submitNewIssue(issue);
    setFilters((prev) => ensureIssueVisibleInFilters(prev, saved));
    setSelectedIssueId(saved.id);
    setMobileView("map");
    setFlyTarget({ lat: saved.lat, lng: saved.lng, zoom: 16, key: Date.now() });
  }, [submitNewIssue]);

  const handleVerify = useCallback((id: string, reopen: boolean, rating?: number, feedback?: string) => {
    citizenVerify(id, reopen, user?.name ?? "Citizen", rating, feedback, currentUserPhone, currentUserId);
    setProofModal(null);
  }, [citizenVerify, user, currentUserPhone, currentUserId]);

  const handleDistrictFly = useCallback((districtId: string) => {
    if (districtId) {
      ensureCitySeedIssues(districtId);
    }
    setFilters((prev) => ({
      ...prev,
      districtId,
      ward:
        prev.ward && districtId && getDistrictIdForWard(prev.ward) !== districtId
          ? ""
          : prev.ward,
    }));
    if (!districtId) {
      setFlyTarget({ lat: 13.0, lng: 76.6, zoom: 7, key: Date.now() });
      return;
    }
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    if (dist) setFlyTarget({ lat: dist.lat, lng: dist.lng, zoom: dist.zoom, key: Date.now() });
  }, [ensureCitySeedIssues]);

  const handleFilterWard = useCallback((wardName: string) => {
    if (!wardName) {
      setFilters((prev) => ({ ...prev, ward: "" }));
      return;
    }
    const wardDistId = getDistrictIdForWard(wardName);
    setFilters((prev) => ({
      ...prev,
      districtId: wardDistId ?? prev.districtId,
      ward: wardName,
    }));
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === wardDistId);
    const ward = dist?.wards.find((w) => w.name === wardName);
    if (ward) {
      setFlyTarget({ lat: ward.lat, lng: ward.lng, zoom: 14, key: Date.now() });
    }
  }, []);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
        Restoring session…
      </div>
    );
  }
  if (!user) return null;
  const effectivePanelWidth = collapsed ? 0 : panelWidth;
  const myOwnedIssues = displayIssues.filter((i) =>
    isIssueOwnedByUser(i, currentUserPhone, currentUserId),
  );
  const myActiveCount = myOwnedIssues.filter((i) => i.status !== "resolved").length;
  const myClosedCount = myOwnedIssues.filter((i) => i.status === "resolved").length;

  return (
    <div className="flex flex-col overflow-hidden w-full max-w-full" style={{ height: "100dvh" }}>
      <DashboardHeader
        onReport={() => setDrawerOpen(true)}
        civicScore={civicScore}
        onProfileClick={() => setProfileOpen(true)}
        onOpenIssue={(issueId, actionRating) => {
          const issue = displayIssues.find((i) => i.id === issueId);
          if (issue) {
            if (actionRating) { setProofModal(issue); }
            else { handlePinFocus(issue); }
          }
        }}
      />
      {simOffset > 0 && (
        <TimeDemoBar simOffset={simOffset} onAdvance={handleAdvance} onReset={handleResetSim} />
      )}

      {/* Mobile toggle */}
      <div className="lg:hidden flex border-b border-slate-200 bg-white flex-shrink-0 w-full max-w-full">
        {(["map", "feed"] as const).map((v) => (
          <button key={v} onClick={() => setMobileView(v)}
            className={`flex-1 min-h-[44px] py-2.5 text-sm font-semibold transition-colors ${mobileView === v ? "text-emerald-700 border-b-2 border-emerald-600" : "text-slate-500"}`}>
            {v === "map" ? t.wardMapTab : t.feedReportsTab}
          </button>
        ))}
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Map pane */}
        <div className={`${mobileView === "map" ? "flex" : "hidden"} lg:flex flex-col flex-1 relative min-w-0 min-h-0 overflow-hidden`}>
          <div className="flex-shrink-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 shadow-sm px-3 py-2">
            {/* Geographic Scope Filter */}
            <div className="flex gap-1 mb-2">
              {([
                { key: "ward",     label: `My Ward`,     count: wardCount     },
                { key: "district", label: `My District`, count: districtCount },
                { key: "all",      label: `All Karnataka`, count: allCount    },
              ] as const).map(({ key, label, count }) => (
                <button
                  key={key}
                  onClick={() => setScopeFilter(key)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all border ${
                    scopeFilter === key
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {label} <span className={`ml-0.5 ${scopeFilter === key ? "text-emerald-100" : "text-slate-400"}`}>({count})</span>
                </button>
              ))}
            </div>
            <MapFilterBar
              filters={filters}
              onFiltersChange={setFilters}
              onDistrictChange={handleDistrictFly}
              userWardName={user.wardName}
              userDistrictId={user.districtId}
              filteredCount={filteredIssues.length}
              totalCount={cityIssues.length}
            />
          </div>
          <div className="flex-1 relative min-h-0">
            <LeafletMap
              issues={scopedIssues}
              preFiltered
              filters={filters}
              flyTarget={flyTarget}
              highlightedIssueId={activeHighlightId}
              onPinClick={handlePinClick}
            />
            {scopedIssues.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[400]">
                <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg border border-slate-200 px-6 py-5 text-center max-w-xs mx-4">
                  <p className="text-2xl mb-2">🏙️</p>
                  <p className="text-sm font-bold text-slate-700">No reports yet</p>
                  <p className="text-xs text-slate-400 mt-1">Submit a civic issue to see it appear on the map.</p>
                </div>
              </div>
            )}
            <AnimatePresence>
              {lastSubmittedIssueId && (() => {
                const livePin = displayIssues.find((i) => i.id === lastSubmittedIssueId);
                if (!livePin) return null;
                return (
                  <motion.div
                    key={livePin.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[450] flex items-center gap-2 rounded-full bg-slate-900/90 text-white px-3.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-sm border border-emerald-400/50"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>{t.liveOnMap} {livePin.ticketId}</span>
                    <span className="text-emerald-300">{livePin.wardName}</span>
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </div>
        </div>

        {/* Resizer */}
        <div onPointerDown={handleResizerPointerDown} onDoubleClick={handleResizerDoubleClick}
          className="hidden lg:flex flex-shrink-0 items-center justify-center w-2.5 relative z-10 group cursor-col-resize hover:bg-emerald-50 transition-colors"
          title="Drag to resize · Double-click to reset">
          <div className="w-1 h-10 rounded-full bg-slate-300 group-hover:bg-emerald-400 group-active:bg-emerald-500 transition-colors" />
        </div>

        {/* Right panel */}
        <div
          className={`${mobileView === "feed" ? "flex w-full max-w-full" : "hidden"} lg:flex lg:flex-shrink-0 lg:w-[var(--panel-w)] h-full min-h-0 overflow-hidden`}
          style={{ "--panel-w": `${effectivePanelWidth}px` } as React.CSSProperties}
        >
          <RightPanel
            issues={displayIssues}
            cityIssuesCount={cityIssues.length}
            filteredIssues={scopedIssues}
            selectedIssueId={activeHighlightId}
            civicScore={civicScore}
            impactSummary={impactSummary}
            filters={filters}
            simOffset={simOffset}
            onFiltersChange={setFilters}
            onConfirm={handleConfirm}
            onViewResolved={(iss) => { setFocusCommentOnOpen(false); setProofModal(iss); }}
            onPinFocus={handlePinFocus}
            onDelete={handleDeleteIssue}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((c) => !c)}
            onFilterWard={handleFilterWard}
          />
        </div>
      </div>

      <button onClick={() => setDrawerOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-emerald-600 text-white shadow-xl flex items-center justify-center hover:bg-emerald-700 transition-colors text-2xl font-light"
        aria-label="Report Civic Issue">+</button>

      <AnimatePresence>
        {drawerOpen && (
          <ReportDrawer
            existingIssues={displayIssues}
            onConfirm={handleConfirm}
            onOpenExisting={handleOpenExistingFromDuplicate}
            onClose={() => setDrawerOpen(false)}
            onSubmit={(issue) => { handleNewIssue(issue); }}
          />
        )}
      </AnimatePresence>

      {/* Hype confirmation toast */}
      <AnimatePresence>
        {hypeToast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9600] px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-bold shadow-2xl border border-emerald-400/40"
          >
            {hypeToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map pin preview card — single clean popup, no Leaflet popup duplication */}
      <AnimatePresence>
        {previewIssue && !proofModalIssue && (
          <motion.div
            key="pin-preview"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[8000] w-full max-w-sm mx-auto px-3 pointer-events-none"
          >
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden pointer-events-auto">
              {previewIssue.beforeImage && (
                <div className="relative h-28">
                  <img src={previewIssue.beforeImage} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <span
                    className="absolute bottom-2 left-3 px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{
                      color: STATUS_CONFIG[previewIssue.status].color,
                      background: STATUS_CONFIG[previewIssue.status].bg,
                    }}>
                    {statusLabel(previewIssue.status)}
                  </span>
                </div>
              )}
              <div className="p-3">
                <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ color: CATEGORY_CONFIG[previewIssue.category].color, background: CATEGORY_CONFIG[previewIssue.category].bg }}>
                    {catLabel(previewIssue.category)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ color: SEVERITY_CONFIG[previewIssue.severity].color, background: SEVERITY_CONFIG[previewIssue.severity].bg }}>
                    {sevLabel(previewIssue.severity)}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 leading-snug mb-0.5">{previewIssue.title}</p>
                <p className="text-xs text-slate-500 mb-3">📍 {previewIssue.landmark}</p>
                <div className="flex gap-2">
                  <button onClick={() => setPreviewIssue(null)}
                    className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors">
                    {t.dismiss}
                  </button>
                  <button
                    onClick={() => {
                      setFocusCommentOnOpen(false);
                      setProofModal(previewIssue);
                      setPreviewIssue(null);
                    }}
                    className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors">
                    {t.viewFullReport}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {proofModalIssue && (
          <ResolvedProofModal
            issue={displayIssues.find((i) => i.id === proofModalIssue.id) ?? proofModalIssue}
            currentUserPhone={currentUserPhone}
            currentUserId={currentUserId}
            focusComment={focusCommentOnOpen}
            onClose={() => { setProofModal(null); setFocusCommentOnOpen(false); }}
            onVerify={handleVerify}
            onDelete={handleDeleteIssue}
            onAddComment={handleAddComment}
            onConfirm={(id) => handleConfirm(id)}
            hasConfirmed={confirmedByMeIds.includes(proofModalIssue.id)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileOpen && user && (
          <CitizenProfileModal
            user={user}
            submittedCount={myOwnedIssues.length}
            activeCount={myActiveCount}
            closedCount={myClosedCount}
            impactSummary={impactSummary}
            onClose={() => setProfileOpen(false)}
            onLogout={() => {
              setProfileOpen(false);
              logout();
              router.replace("/");
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
