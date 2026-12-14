"use client";
import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  MapPin as MapPinIcon, Camera, Upload, Navigation, CheckCircle2,
  Loader2, Shield, Clock, AlertTriangle, Play, ArrowLeft, Smartphone,
  FileText, ExternalLink, Lock, IndianRupee, Languages,
} from "lucide-react";
import { MapPin as MapPinType } from "@/lib/mockData";
import { useIssues, FieldDispatchRecord, OfficerStamp } from "@/lib/issueStore";
import { CATEGORY_CONFIG, STATUS_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { checkGeoFence } from "@/lib/slaUtils";
import { maskMobile, REAL_TEST_PHONES } from "@/lib/officialRoster";
import { analyzeCivicIssueWithAI, evaluateFundMisuse } from "@/lib/aiAnalyzer";
import {
  WORK_ORDER_LANGS,
  WorkOrderLang,
  CATEGORY_I18N,
  STATUS_I18N,
  getWorkOrderCopy,
  translateProblemSummary,
} from "@/lib/workOrderI18n";
import AiAnalysisCard from "@/components/AiAnalysisCard";
import GeoVerifyBadge from "@/components/GeoVerifyBadge";
import SlaCountdown from "@/components/SlaCountdown";
import { MapFilters } from "@/components/dashboard/MapFilterBar";

const LeafletMap = dynamic(() => import("@/components/dashboard/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-slate-100 text-xs text-slate-400">
      Loading location pin…
    </div>
  ),
});

const DEMO_AFTERS = [
  "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
  "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
];

interface Props {
  issue: MapPinType;
  dispatchRecord?: FieldDispatchRecord;
}

export default function FieldExecutionCard({ issue, dispatchRecord }: Props) {
  const { acknowledgeIssue, submitProof } = useIssues();

  const [afterImg, setAfterImg] = useState(issue.afterImage ?? "");
  const [notes, setNotes] = useState(issue.fieldNotes ?? "");
  const [woLang, setWoLang] = useState<WorkOrderLang>(dispatchRecord?.dispatchLang ?? "en");
  const [expenseInput, setExpenseInput] = useState(
    issue.claimedExpenseInr ? String(issue.claimedExpenseInr) : "",
  );
  const [billNote, setBillNote] = useState(issue.expenseBillNote ?? "");
  const [proofLat, setProofLat] = useState<number | undefined>(issue.proofLat);
  const [proofLng, setProofLng] = useState<number | undefined>(issue.proofLng);
  const [geoResult, setGeoResult] = useState<{ verified: boolean; distanceM: number } | null>(
    issue.proofGeoVerified !== undefined && issue.proofGeoDistanceM !== undefined
      ? { verified: issue.proofGeoVerified, distanceM: issue.proofGeoDistanceM }
      : null,
  );
  const [locating, setLocating] = useState(false);
  const [acking, setAcking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(
    issue.status === "proof_uploaded" || issue.status === "pending_approval" || issue.status === "resolved",
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const officerStamp: OfficerStamp = {
    name: dispatchRecord?.subordinateName ?? issue.assignedTo ?? "Ward Field Officer",
    empId: dispatchRecord?.subordinateEmpId ?? issue.assignedToId,
    designation: "Ward Dedicated Field Engineer",
  };
  const officerMobile = dispatchRecord?.subordinateMobile ?? issue.assignedToMobile ?? REAL_TEST_PHONES[0];
  const baseAi =
    issue.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: issue.beforeImage,
      title: issue.title,
      description: issue.description,
      category: issue.category,
      severity: issue.severity,
      rootCause: issue.rootCause,
      districtName: issue.districtName ?? "Mysuru",
      wardName: issue.wardName ?? "Ward 24 • Kuvempunagar",
      landmark: issue.landmark,
      lat: issue.lat,
      lng: issue.lng,
      confirmations: issue.confirmations,
    });
  const parsedExpense = expenseInput.trim() ? Number(expenseInput) : undefined;
  const liveAudit = evaluateFundMisuse(baseAi.estimatedTotalCostInr, parsedExpense);
  const liveAi = { ...baseAi, fundMisuseAudit: liveAudit };
  const authorityBy = dispatchRecord?.authorityName ?? issue.assignedBy ?? "Ward Authority";
  const authorityId = dispatchRecord?.authorityEmpId ?? issue.assignedById;
  const instructions =
    dispatchRecord?.instructions ??
    issue.dispatchNotes ??
    "Inspect site, complete repair with safety barricading, verify geo-fence proximity, and upload completion photo.";

  const catCfg = CATEGORY_CONFIG[issue.category];
  const statCfg = STATUS_CONFIG[issue.status];
  const sevCfg = SEVERITY_CONFIG[issue.severity];
  const copy = getWorkOrderCopy(woLang);
  const localizedProblem = translateProblemSummary(issue, woLang);
  const localizedCat = CATEGORY_I18N[issue.category]?.[woLang] ?? catCfg.label;
  const localizedStatus = STATUS_I18N[issue.status]?.[woLang] ?? statCfg.label;
  const mapFilters: MapFilters = { status: "all", category: "", search: "", ward: "" };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAfterImg(URL.createObjectURL(file));
  };

  const handleVerifyGeo = () => {
    setLocating(true);
    const applyCoords = (lat: number, lng: number) => {
      setProofLat(lat);
      setProofLng(lng);
      setGeoResult(checkGeoFence(issue.lat, issue.lng, lat, lng));
      setLocating(false);
    };

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => applyCoords(pos.coords.latitude, pos.coords.longitude),
        () => {
          // Simulated on-site GPS reading within ~40m for demo/desktop testing
          applyCoords(issue.lat + 0.00025, issue.lng - 0.0002);
        },
        { timeout: 6000, enableHighAccuracy: true },
      );
    } else {
      applyCoords(issue.lat + 0.00025, issue.lng - 0.0002);
    }
  };

  const handleAck = async () => {
    setAcking(true);
    await new Promise((r) => setTimeout(r, 450));
    acknowledgeIssue(issue.id, officerStamp);
    setAcking(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!afterImg || !notes.trim()) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 650));
    submitProof(
      issue.id,
      afterImg,
      notes.trim(),
      officerStamp,
      proofLat,
      proofLng,
      parsedExpense && Number.isFinite(parsedExpense) && parsedExpense > 0 ? parsedExpense : undefined,
      billNote.trim() || undefined,
    );
    setSubmitting(false);
    setCompleted(true);
  };

  const canSubmit = !!afterImg && notes.trim().length > 0;

  return (
    <div className="min-h-screen bg-slate-100 py-4 px-3 sm:px-6">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
          >
            <ArrowLeft size={13} /> Back to Portal
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
            <Lock size={11} /> 1-Tap Magic-Link Task · No Login Needed
          </span>
        </div>

        {/* Mobile Field Execution Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden"
        >
          {/* Officer & Ticket Header */}
          <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                  {copy.headerBadge}
                </p>
                <p className="text-lg font-black font-mono mt-0.5">{issue.ticketId}</p>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-xs font-bold flex-shrink-0"
                style={{ color: statCfg.color, background: statCfg.bg }}
              >
                {localizedStatus}
              </span>
            </div>

            {/* One-Tap Translate Work Order Bar */}
            <div className="flex items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                <Languages size={13} className="text-emerald-400" />
                {copy.translateLabel}:
              </span>
              <div className="flex gap-1">
                {WORK_ORDER_LANGS.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setWoLang(l.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      woLang === l.key
                        ? "bg-emerald-500 text-white shadow-sm"
                        : "bg-white/10 text-slate-200 hover:bg-white/20"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-2xl px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-white truncate">
                  👷 {officerStamp.name}
                  {officerStamp.empId && (
                    <span className="ml-1.5 font-mono text-sky-300">({officerStamp.empId})</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-300">
                  Assigned by {authorityBy}
                  {authorityId ? ` [${authorityId}]` : ""}
                </p>
              </div>
              <span className="flex items-center gap-1 font-mono text-[11px] text-emerald-300 bg-white/10 px-2 py-1 rounded-lg flex-shrink-0">
                <Smartphone size={11} /> {maskMobile(officerMobile)}
              </span>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Issue Details & SLA */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                  style={{ color: catCfg.color, background: catCfg.bg }}
                >
                  {localizedCat}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                  style={{ color: sevCfg.color, background: sevCfg.bg }}
                >
                  {sevCfg.label}
                </span>
                {issue.deadline && (
                  <span className="ml-auto text-xs text-slate-500 flex items-center gap-1 font-semibold">
                    <Clock size={12} /> {copy.slaDeadline}: {issue.deadline}
                  </span>
                )}
              </div>
              <h1 className="text-base font-extrabold text-slate-900 leading-snug">{localizedProblem}</h1>
              <p className="text-xs text-slate-600 leading-relaxed">{issue.description}</p>
              <SlaCountdown issue={issue} compact />
            </div>

            {/* Authority Instructions */}
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1">
              <p className="text-[11px] font-extrabold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                <Shield size={12} className="text-amber-700" /> {copy.authorityInstructions}
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">{instructions}</p>
            </div>

            {/* NagaraPulse AI Work Plan, Crew, BOM & Daily Cost */}
            <AiAnalysisCard
              analysis={liveAi}
              title={copy.aiSummaryTitle}
              lang={woLang}
              category={issue.category}
            />

            {/* Rework warning if reopened */}
            {issue.status === "reopened" && issue.rejectionNote && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start gap-2">
                <AlertTriangle size={14} className="text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-red-800">Rework Required</p>
                  <p className="text-xs text-red-700 mt-0.5">{issue.rejectionNote}</p>
                </div>
              </div>
            )}

            {/* Before Photo + Exact Location Pin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Reported Photo (Before)
                </p>
                <div className="relative h-36 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  {issue.beforeImage ? (
                    <img src={issue.beforeImage} alt="Before" className="w-full h-full object-cover" />
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No photo attached
                    </div>
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                    BEFORE
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Exact Location Pin
                </p>
                <div className="relative h-36 rounded-2xl overflow-hidden border border-slate-200">
                  <LeafletMap
                    issues={[issue]}
                    filters={mapFilters}
                    flyTarget={{ lat: issue.lat, lng: issue.lng, zoom: 16 }}
                    highlightedIssueId={issue.id}
                    onPinClick={() => {}}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">
              <span className="text-slate-600 truncate">
                <MapPinIcon size={12} className="inline mr-1 text-red-500" />
                <strong>{issue.landmark}</strong> · {issue.wardName}
              </span>
              <a
                href={`https://www.google.com/maps?q=${issue.lat},${issue.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 font-bold hover:underline flex items-center gap-1 flex-shrink-0"
              >
                Navigate <ExternalLink size={10} />
              </a>
            </div>

            {completed ? (
              <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={26} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-base font-extrabold text-emerald-950">
                    {copy.stage1DoneTitle}
                  </p>
                  <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                    {copy.stage1DoneBody}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Link
                    href="/dashboard"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors text-center"
                  >
                    Open Dashboard View
                  </Link>
                  <Link
                    href="/"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-colors text-center"
                  >
                    Back to Citizen / Authority Login
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 pt-1 border-t border-slate-100">
                {/* Optional Start Work button if still assigned */}
                {issue.status === "assigned" && (
                  <button
                    type="button"
                    onClick={handleAck}
                    disabled={acking}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-colors disabled:opacity-60"
                  >
                    {acking ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Marking Work In Progress…
                      </>
                    ) : (
                      <>
                        <Play size={14} /> Tap to Mark &ldquo;Work In Progress&rdquo;
                      </>
                    )}
                  </button>
                )}

                {/* After Completion Photo */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                    1. After Completion Photo <span className="text-red-500">*</span>
                  </p>
                  {afterImg ? (
                    <div className="relative h-40 rounded-2xl overflow-hidden border-2 border-emerald-400">
                      <img src={afterImg} alt="After completion" className="w-full h-full object-cover" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                        AFTER ✓
                      </span>
                      <button
                        type="button"
                        onClick={() => setAfterImg("")}
                        className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold hover:bg-black/80"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-slate-300 rounded-2xl p-4 bg-slate-50 space-y-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAfterImg(DEMO_AFTERS[0])}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                        >
                          <Camera size={14} /> Quick Camera (Demo)
                        </button>
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
                        >
                          <Upload size={14} /> Upload Photo
                        </button>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={handleFile}
                        />
                      </div>
                      <div className="flex gap-2 justify-center">
                        {DEMO_AFTERS.map((url, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setAfterImg(url)}
                            className="rounded-xl overflow-hidden border-2 border-slate-200 hover:border-emerald-400 transition-colors"
                          >
                            <img src={url} alt={`Demo after ${idx + 1}`} className="w-16 h-12 object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* GPS Geo-Fence Proximity */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                    2. GPS Geo-Fence Proximity
                  </p>
                  {geoResult ? (
                    <div className="space-y-1.5">
                      <GeoVerifyBadge verified={geoResult.verified} distanceM={geoResult.distanceM} />
                      {proofLat !== undefined && proofLng !== undefined && (
                        <p className="text-[11px] font-mono text-slate-500">
                          Captured: {proofLat.toFixed(4)}°N, {proofLng.toFixed(4)}°E
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleVerifyGeo}
                      disabled={locating}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 disabled:opacity-60 transition-colors"
                    >
                      {locating ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> Checking GPS proximity…
                        </>
                      ) : (
                        <>
                          <Navigation size={14} /> Verify GPS Geo-Fence Proximity
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Brief Field Notes */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1.5">
                    <FileText size={12} /> 3. Brief Field Notes <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Describe repair work completed, safety checks, and site clearance…"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                </div>

                {/* Optional Expense Claim / Vendor Bill (triggers live AI Fund Misuse Audit) */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1.5">
                    <IndianRupee size={12} className="text-indigo-600" /> 4. Optional Expense Bill (AI Fund Misuse Check)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={expenseInput}
                      onChange={(e) => setExpenseInput(e.target.value)}
                      placeholder={`AI Est: ₹${baseAi.estimatedTotalCostInr}`}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      value={billNote}
                      onChange={(e) => setBillNote(e.target.value)}
                      placeholder="Bill ref / vendor note (optional)"
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !canSubmit}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-200 hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-45 disabled:cursor-not-allowed transition-all"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Submitting Final Photo…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} /> {copy.submitDoneBtn}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
