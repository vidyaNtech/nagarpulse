"use client";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Camera, Upload, AlertCircle, MapPin as MapPinIcon, Mic, MicOff,
  ChevronRight, ChevronLeft, CheckCircle2, AlertTriangle, Car,
  Zap, Trash2, Droplets, Building2, Loader2, Navigation, Lock,
  Users, TrendingUp, Flame, MessageSquare,
} from "lucide-react";
import {
  MapPin as MapPinType, IssueCategory, IssueSeverity,
  ROOT_CAUSES, SEVERITY_POINTS,
} from "@/lib/mockData";
import { CATEGORY_CONFIG, SEVERITY_CONFIG, STATUS_CONFIG } from "@/lib/categoryConfig";
import { KARNATAKA_DISTRICTS, Ward, resolveDistrictFromLatLng } from "@/lib/karnatakaData";
import { getConfirmationTier } from "@/lib/slaUtils";
import { findSimilarIssues, SimilarIssueMatch } from "@/lib/duplicateDetection";
import { detectCategoryFromText } from "@/lib/voiceUtils";
import { useSession } from "@/lib/session";
import { normalizeOwnerKey } from "@/lib/civicScore";
import { useLanguage } from "@/lib/languageStore";
import { CATEGORY_ICON_META, normalizeWardAndDistrict, resolveNonOverlappingCoords, isValidLatLng, readImageFileAsDataUrl } from "@/lib/issueUtils";
import { analyzeCivicIssueWithAI, extractWardNumber } from "@/lib/aiAnalyzer";
import CitizenAiEstimateCard from "@/components/CitizenAiEstimateCard";

interface Props {
  existingIssues: MapPinType[];
  onClose: () => void;
  onSubmit: (issue: MapPinType) => void;
  onConfirm?: (id: string, issue?: MapPinType) => void;
  onOpenExisting?: (issue: MapPinType) => void;
}

const CATEGORIES: { key: IssueCategory; icon: React.ReactNode }[] = [
  { key: "pothole", icon: <AlertTriangle size={20} /> },
  { key: "traffic", icon: <Car size={20} /> },
  { key: "streetlight", icon: <Zap size={20} /> },
  { key: "waste", icon: <Trash2 size={20} /> },
  { key: "drainage", icon: <Droplets size={20} /> },
  { key: "flyover", icon: <Building2 size={20} /> },
];

const SEVERITIES: IssueSeverity[] = ["low", "medium", "high", "critical"];

// ── Step indicator ─────────────────────────────────────────────────────────────
function StepIndicator({ step }: { step: number }) {
  const { t } = useLanguage();
  const labels = [t.stepLocation, t.stepCategory, t.stepPhotoDesc];
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3].map((s) => (
        <div key={s} className="flex items-center gap-1">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
            s < step ? "bg-emerald-500 border-emerald-500 text-white"
            : s === step ? "bg-white border-emerald-500 text-emerald-600"
            : "bg-white border-slate-300 text-slate-400"
          }`}>
            {s < step ? "✓" : s}
          </div>
          {s < 3 && <div className={`w-6 h-0.5 ${s < step ? "bg-emerald-500" : "bg-slate-200"}`} />}
        </div>
      ))}
      <span className="ml-2 text-xs text-white/60">{labels[step - 1]}</span>
    </div>
  );
}

// ── Step 1 — Verified Location & Target Ward ───────────────────────────────────
interface Step1Data {
  lat: number;
  lng: number;
  districtId: string;
  districtName: string;
  wardId: string;
  wardName: string;
  landmark: string;
  coordSource: "gps" | "ward" | "manual";
}

function Step1({
  existingIssues,
  defaultDistrictId,
  defaultWardId,
  onNext,
}: {
  existingIssues: MapPinType[];
  defaultDistrictId?: string;
  defaultWardId?: string;
  onNext: (d: Step1Data) => void;
}) {
  const { t } = useLanguage();
  const initLoc = normalizeWardAndDistrict({
    districtId: defaultDistrictId || "mysuru",
    wardId: defaultWardId || "mys_03",
  });
  const initCoords = resolveNonOverlappingCoords(
    initLoc.wardLat,
    initLoc.wardLng,
    initLoc.wardLat,
    initLoc.wardLng,
    existingIssues,
    existingIssues.length + 1,
  );

  const [lat, setLat] = useState<number | null>(initCoords.lat);
  const [lng, setLng] = useState<number | null>(initCoords.lng);
  const [coordSource, setCoordSource] = useState<"gps" | "ward" | "manual">("ward");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [verified, setVerified] = useState(false);
  const [districtId, setDistrictId] = useState(initLoc.districtId);
  const [wardId, setWardId] = useState(initLoc.wardId);
  const [landmark, setLandmark] = useState("");
  const [resolvedDistrict, setResolvedDistrict] = useState(initLoc.districtName);
  const [resolvedWard, setResolvedWard] = useState(initLoc.wardName);

  const wards: Ward[] = KARNATAKA_DISTRICTS.find((d) => d.id === districtId)?.wards ?? [];

  const handleDistrictChange = (newDistrictId: string) => {
    setDistrictId(newDistrictId);
    setWardId("");
    setVerified(false);
    setCoordSource("ward");
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === newDistrictId);
    if (dist) {
      setResolvedDistrict(dist.name);
      const firstWard = dist.wards[0];
      if (firstWard) {
        setResolvedWard(firstWard.name);
        const coords = resolveNonOverlappingCoords(
          firstWard.lat,
          firstWard.lng,
          firstWard.lat,
          firstWard.lng,
          existingIssues,
          existingIssues.length + 1,
        );
        setLat(coords.lat);
        setLng(coords.lng);
      } else {
        setResolvedWard("");
        setLat(dist.lat);
        setLng(dist.lng);
      }
    }
  };

  const handleWardChange = (newWardId: string) => {
    setWardId(newWardId);
    setVerified(false);
    setCoordSource("ward");
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    const ward = dist?.wards.find((w) => w.id === newWardId);
    if (dist) setResolvedDistrict(dist.name);
    if (ward) {
      setResolvedWard(ward.name);
      const coords = resolveNonOverlappingCoords(
        ward.lat,
        ward.lng,
        ward.lat,
        ward.lng,
        existingIssues,
        existingIssues.length + 1,
      );
      setLat(coords.lat);
      setLng(coords.lng);
    }
  };

  const handleLandmarkChange = (value: string) => {
    setLandmark(value);
    if (!wardId && value.trim().length >= 3) {
      const matched = normalizeWardAndDistrict({ districtId, landmark: value });
      setCoordSource("manual");
      setResolvedDistrict(matched.districtName);
      setResolvedWard(matched.wardName);
      const coords = resolveNonOverlappingCoords(
        matched.wardLat,
        matched.wardLng,
        matched.wardLat,
        matched.wardLng,
        existingIssues,
        existingIssues.length + 1,
      );
      setLat(coords.lat);
      setLng(coords.lng);
    }
  };

  const handleGps = () => {
    setGpsLoading(true);
    setGpsError("");
    setVerified(false);

    if (!navigator.geolocation) {
      setGpsError("Geolocation not supported. Please select district/ward manually.");
      setGpsLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const { district, ward } = resolveDistrictFromLatLng(latitude, longitude);
        setCoordSource("gps");
        setLat(latitude);
        setLng(longitude);
        setDistrictId(district.id);
        setWardId(ward.id);
        setResolvedDistrict(district.name);
        setResolvedWard(ward.name);
        setGpsLoading(false);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? "Location permission denied. Using selected district/ward instead."
            : "Could not get GPS location. Please select manually."
        );
        setGpsLoading(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleVerify = () => {
    const loc = normalizeWardAndDistrict({
      districtId,
      districtName: resolvedDistrict,
      wardId,
      wardName: resolvedWard,
      landmark,
      lat: lat ?? undefined,
      lng: lng ?? undefined,
    });
    const finalCoords =
      coordSource === "gps" && isValidLatLng(lat, lng)
        ? resolveNonOverlappingCoords(lat, lng, loc.wardLat, loc.wardLng, existingIssues, existingIssues.length + 1)
        : resolveNonOverlappingCoords(lat, lng, loc.wardLat, loc.wardLng, existingIssues, existingIssues.length + 1);
    setLat(finalCoords.lat);
    setLng(finalCoords.lng);
    setDistrictId(loc.districtId);
    setWardId(loc.wardId);
    setResolvedDistrict(loc.districtName);
    setResolvedWard(loc.wardName);
    setVerified(true);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t.step1Heading}</p>

      {/* GPS button */}
      <button
        type="button"
        onClick={handleGps}
        disabled={gpsLoading}
        className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-70 transition-colors"
      >
        {gpsLoading ? <><Loader2 size={16} className="animate-spin" /> {t.detectingLocation}</> : <><Navigation size={16} /> {t.useCurrentGps}</>}
      </button>

      {gpsError && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
          <AlertCircle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">{gpsError}</p>
        </div>
      )}

      {/* Manual district + ward */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.orSelectManually}</p>
        <select
          value={districtId}
          onChange={(e) => handleDistrictChange(e.target.value)}
          className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          {KARNATAKA_DISTRICTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select
          value={wardId}
          onChange={(e) => handleWardChange(e.target.value)}
          className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="">{t.ward}</option>
          {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </div>

      {/* Landmark */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">{t.nearbyLandmark}</label>
        <input
          type="text"
          value={landmark}
          onChange={(e) => handleLandmarkChange(e.target.value)}
          placeholder={t.landmarkPlaceholder}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Mini map preview */}
      <div className="relative bg-slate-100 rounded-2xl overflow-hidden h-28 border border-slate-200 flex items-center justify-center">
        <div className="text-center space-y-1">
          <MapPinIcon size={20} className="text-red-500 mx-auto" />
          {lat !== null && lng !== null ? (
            <p className="text-xs font-mono text-slate-600">{lat.toFixed(4)}°N, {lng.toFixed(4)}°E</p>
          ) : (
            <p className="text-xs text-slate-400">{t.waitingForLocation}</p>
          )}
          <p className="text-xs text-slate-500">{resolvedDistrict} — {resolvedWard || "Auto-resolving ward"}</p>
        </div>
      </div>

      {/* Verify Location button */}
      {!verified ? (
        <button
          type="button"
          disabled={(!lat || !lng) && !landmark.trim() && !districtId}
          onClick={handleVerify}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-800 text-white rounded-xl font-semibold text-sm hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Lock size={15} /> {t.verifyLocation}
        </button>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3"
          >
            <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold text-emerald-800">{t.locationVerified}</p>
              <p className="text-xs text-emerald-700">
                {t.autoRoutingTo} <strong>{resolvedDistrict} — {resolvedWard}</strong> {t.municipalTeam}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      <button
        type="button"
        disabled={!verified}
        onClick={() => onNext({
          lat: lat!,
          lng: lng!,
          districtId,
          districtName: resolvedDistrict,
          wardId,
          wardName: resolvedWard,
          landmark,
          coordSource,
        })}
        className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {t.continueBtn} <ChevronRight size={16} />
      </button>
    </div>
  );
}

// ── Step 2 — Category, Root Cause & Severity ───────────────────────────────────
interface Step2Data { category: IssueCategory; rootCause: string; severity: IssueSeverity; }

function Step2({ onNext, onBack }: { onNext: (d: Step2Data) => void; onBack: () => void; }) {
  const { t, catLabel, sevLabel } = useLanguage();
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [rootCause, setRootCause] = useState("");
  const [severity, setSeverity] = useState<IssueSeverity | null>(null);
  const rootCauses = category ? ROOT_CAUSES[category] : [];

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t.step2Heading}</p>

      {/* Category grid */}
      <div>
        <p className="text-xs text-slate-600 font-medium mb-2">{t.issueCategoryLabel}</p>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map(({ key, icon }) => {
            const cfg = CATEGORY_CONFIG[key];
            const sel = category === key;
            return (
              <button key={key} type="button" onClick={() => { setCategory(key); setRootCause(""); }}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-xs font-semibold ${
                  sel ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <span style={{ color: sel ? "#059669" : cfg.color }}>{icon}</span>
                {catLabel(key)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Root cause chips */}
      <AnimatePresence>
        {category && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            <p className="text-xs text-slate-600 font-medium">{t.rootCauseLabel}</p>
            <div className="flex flex-wrap gap-1.5">
              {rootCauses.map((rc) => (
                <button key={rc} type="button" onClick={() => setRootCause(rc)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                    rootCause === rc ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-200 text-slate-600 hover:border-slate-400"
                  }`}
                >
                  {rc}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Severity */}
      <div>
        <p className="text-xs text-slate-600 font-medium mb-2">{t.severityLabel}</p>
        <div className="grid grid-cols-4 gap-2">
          {SEVERITIES.map((sev) => {
            const cfg = SEVERITY_CONFIG[sev];
            const sel = severity === sev;
            return (
              <button key={sev} type="button" onClick={() => setSeverity(sev)}
                className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border-2 transition-all text-xs font-black capitalize ${
                  sel ? "" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
                style={sel ? { borderColor: cfg.color, background: cfg.bg, color: cfg.color } : {}}
              >
                {sevLabel(sev)}
                <span className="text-xs tabular-nums font-semibold">+{SEVERITY_POINTS[sev]}{t.pts}</span>
              </button>
            );
          })}
        </div>
        {severity && (
          <p className="text-xs text-emerald-600 font-semibold mt-2">
            {t.earnPointsHint}
          </p>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex items-center gap-1 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-slate-50">
          <ChevronLeft size={15} /> {t.back}
        </button>
        <button type="button" disabled={!category || !rootCause || !severity}
          onClick={() => onNext({ category: category!, rootCause, severity: severity! })}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {t.continueBtn} <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

// ── Step 3 — Photo Evidence & Working Voice Input ──────────────────────────────
interface Step3Props {
  onBack: () => void;
  onSubmit: (title: string, description: string, imgUrl: string) => void;
  onCategoryDetected?: (cat: IssueCategory) => void;
  existingIssues: MapPinType[];
  dismissedDuplicates: boolean;
  onDismissDuplicates: () => void;
  onHypeExisting?: (issue: MapPinType) => void;
  onOpenExisting?: (issue: MapPinType) => void;
  category: IssueCategory;
  severity: IssueSeverity;
  lat: number;
  lng: number;
  landmark: string;
  wardName: string;
  districtName: string;
}

// Minimal SpeechRecognition type declaration
interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: Event) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

function Step3({
  onBack,
  onSubmit,
  onCategoryDetected,
  existingIssues,
  dismissedDuplicates,
  onDismissDuplicates,
  onHypeExisting,
  onOpenExisting,
  category,
  severity,
  lat,
  lng,
  landmark,
  wardName,
  districtName,
}: Step3Props) {
  const { lang, t, catLabel, statusLabel } = useLanguage();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "kn-IN" | "hi-IN">(
    lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN",
  );
  const [speechSupported, setSpeechSupported] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [detectedCategory, setDetectedCategory] = useState<IssueCategory | null>(null);
  const [dismissedDetection, setDismissedDetection] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const descriptionRef = useRef(description);
  descriptionRef.current = description;
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const onCategoryDetectedRef = useRef(onCategoryDetected);
  onCategoryDetectedRef.current = onCategoryDetected;

  useEffect(() => {
    const supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    setSpeechSupported(supported);
  }, []);

  const liveMatches = useMemo(
    () =>
      findSimilarIssues(
        {
          title,
          description,
          category,
          wardName,
          landmark,
          districtName,
          lat,
          lng,
        },
        existingIssues,
        { radiusMetres: 300, maxResults: 2 },
      ),
    [title, description, category, wardName, landmark, districtName, lat, lng, existingIssues],
  );

  const handleCapture = () => {
    setPreview("https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80");
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (dataUrl) setPreview(dataUrl);
    } catch {
      // ignore failed read
    }
  };

  const startVoice = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = voiceLang;
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (e: SpeechRecognitionEvent) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ");
      const newDescription = descriptionRef.current
        ? `${descriptionRef.current} ${transcript}`
        : transcript;
      descriptionRef.current = newDescription;
      setDescription(newDescription);
      const detected = detectCategoryFromText(newDescription);
      if (detected && detected !== categoryRef.current) {
        setDetectedCategory(detected);
        setDismissedDetection(false);
        onCategoryDetectedRef.current?.(detected);
      }
    };
    rec.onerror = () => { setRecording(false); };
    rec.onend = () => { setRecording(false); };
    rec.start();
    recognitionRef.current = rec;
    setRecording(true);
  }, [voiceLang]);

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop();
    setRecording(false);
  }, []);

  const handleSubmit = () => {
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      onSubmit(
        title || `${CATEGORY_CONFIG[category].label} at ${wardName}`,
        description,
        preview || ""
      );
    }, 500);
  };

  const stamp = `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
  const ts = new Date().toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t.step3Heading}</p>

      {/* Photo zone */}
      {!preview ? (
        <div className="border-2 border-dashed border-slate-300 rounded-2xl p-7 flex flex-col items-center gap-3 bg-slate-50 hover:border-emerald-400 transition-colors">
          <div className="text-slate-400"><Camera size={28} /></div>
          <p className="text-sm font-semibold text-slate-700">{t.addPhotoEvidence}</p>
          <p className="text-xs text-slate-500">{t.gpsTimestampNote}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={handleCapture}
              className="flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors">
              <Camera size={14} /> {t.captureBtn}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors">
              <Upload size={14} /> {t.uploadBtn}
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
        </div>
      ) : (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200">
          <img src={preview} alt="Evidence" className="w-full h-40 object-cover" />
          <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-3 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-mono">{stamp}</span>
              <span className="text-white/70">{ts}</span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 text-xs font-semibold">{wardName} · {t.verified}</span>
            </div>
          </div>
          <button type="button" onClick={() => setPreview(null)}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70">
            <X size={12} />
          </button>
        </div>
      )}

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">{t.issueTitleLabel}</label>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder={`${catLabel(category)}…`}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Description + Voice */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.descriptionLabel}</label>
          <div className="flex items-center gap-1.5">
            {/* Language selector */}
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as "en-IN" | "kn-IN" | "hi-IN")}
              className="text-xs border border-slate-200 rounded-lg px-1.5 py-1 bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="en-IN">EN</option>
              <option value="kn-IN">ಕನ್ನಡ</option>
              <option value="hi-IN">हिंदी</option>
            </select>

            {/* Mic button */}
            {speechSupported === false ? (
              <span className="flex items-center gap-1 text-xs text-slate-400 border border-slate-200 rounded-full px-2 py-1">
                <MicOff size={11} /> {t.notSupported}
              </span>
            ) : (
              <button type="button"
                onClick={recording ? stopVoice : startVoice}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  recording
                    ? "bg-red-50 border-red-300 text-red-600"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {recording ? (
                  <><span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> {t.recordingLabel}</>
                ) : (
                  <><Mic size={12} /> {t.voiceBtn}</>
                )}
              </button>
            )}
          </div>
        </div>
        <textarea
          value={description}
          onChange={(e) => {
            const val = e.target.value;
            setDescription(val);
            const detected = detectCategoryFromText(val);
            if (detected && detected !== category) {
              setDetectedCategory(detected);
              setDismissedDetection(false);
            } else {
              setDetectedCategory(null);
            }
          }}
          rows={3}
          placeholder={t.descriptionPlaceholder}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
        />
        {/* Auto-detected category chip */}
        {detectedCategory && !dismissedDetection && (
          <div className="mt-2 flex items-center gap-2 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 flex-wrap">
            <span className="text-xs text-sky-700 font-semibold">
              {t.autoDetectedCat}{" "}
              <span className="font-black capitalize">{catLabel(detectedCategory)}</span>
              {" "}{t.overrideQ}
            </span>
            <button
              type="button"
              onClick={() => {
                onCategoryDetected?.(detectedCategory);
                setDismissedDetection(true);
              }}
              className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors"
            >
              {t.useBtn}
            </button>
            <button
              type="button"
              onClick={() => setDismissedDetection(true)}
              className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-600 text-xs font-semibold hover:bg-sky-100 transition-colors"
            >
              {t.keepBtn}
            </button>
          </div>
        )}
        {recording && (
          <p className="text-xs text-red-500 mt-1 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            Listening in {voiceLang === "kn-IN" ? "Kannada" : voiceLang === "hi-IN" ? "Hindi" : "English"}… Speak now.
          </p>
        )}
      </div>

      {/* Cross-ward routing badge */}
      <div className="bg-sky-50 border border-sky-200 rounded-xl px-3 py-2.5 flex items-start gap-2">
        <MapPinIcon size={14} className="text-sky-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-sky-800">{t.districtWardRouting}</p>
          <p className="text-xs text-sky-700">
            {t.routedTo} <strong>{districtName} {t.districtAuthority}</strong> → #{extractWardNumber(wardName)} ({wardName})
          </p>
        </div>
      </div>

      {/* Live Citizen AI Image & Severity Minimum Time-to-Resolve Estimate (no internal cost/crew/audit exposure) */}
      <CitizenAiEstimateCard
        image={preview ?? undefined}
        category={category}
        severity={severity}
        title={title}
        description={description}
        landmark={landmark}
      />

      {/* Real-time Duplicate Detection Preview Card right above Submit */}
      <AnimatePresence>
        {liveMatches.length > 0 && !dismissedDuplicates && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-sky-50 p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AlertCircle size={14} className="text-amber-600 flex-shrink-0" />
                <p className="text-xs font-extrabold text-amber-900">
                  {t.similarIssueNearby}
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissDuplicates}
                className="text-amber-500 hover:text-amber-700 text-xs font-semibold"
                aria-label="Dismiss duplicate notice"
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-1.5">
              {liveMatches.map(({ issue, matchReason }) => {
                const statusCfg = STATUS_CONFIG[issue.status];
                return (
                  <div
                    key={issue.id}
                    className="bg-white/90 border border-amber-200 rounded-lg p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-snug">
                          {issue.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {issue.ticketId} · Reported by <strong>{issue.reportedBy}</strong> · 📍 {issue.landmark}
                        </p>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0"
                        style={{ color: statusCfg.color, background: statusCfg.bg }}
                      >
                        {statusLabel(issue.status)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] font-medium text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                        {matchReason}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {onHypeExisting && (
                          <button
                            type="button"
                            onClick={() => onHypeExisting(issue)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                          >
                            <Flame size={11} /> {t.hypeReportBtn} ({issue.confirmations})
                          </button>
                        )}
                        {onOpenExisting && (
                          <button
                            type="button"
                            onClick={() => onOpenExisting(issue)}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center gap-1 transition-colors"
                          >
                            <MessageSquare size={11} /> {t.commentViewCardBtn}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex items-center gap-1 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-slate-50">
          <ChevronLeft size={15} /> {t.back}
        </button>
        <button type="button" onClick={handleSubmit} disabled={submitting}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-70 shadow-md shadow-emerald-200 transition-all"
        >
          {submitting
            ? <><Loader2 size={15} className="animate-spin" /> {t.submittingBtn}</>
            : <><CheckCircle2 size={15} /> {t.submitReportBtn}</>}
        </button>
      </div>
    </div>
  );
}

// ── Ticket Receipt ─────────────────────────────────────────────────────────────
function TicketReceipt({
  ticketId,
  wardName,
  districtName,
  submittedIssue,
  onClose,
}: {
  ticketId: string;
  wardName: string;
  districtName: string;
  submittedIssue?: MapPinType | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center text-center space-y-4 py-2"
    >
      <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center">
        <CheckCircle2 size={30} className="text-emerald-600" />
      </div>
      <div>
        <p className="text-lg font-black text-slate-900">{t.reportSubmittedTitle}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {t.routedTo} <strong>{districtName} {t.districtAuthority}</strong> · #{extractWardNumber(wardName)}
        </p>
      </div>
      <div className="bg-[#0F172A] text-white rounded-2xl p-4 w-full text-left space-y-2">
        <p className="text-xs text-white/50 uppercase tracking-wide">{t.officialTicketReceipt}</p>
        <p className="text-xl font-black text-emerald-400 font-mono">{ticketId}</p>
        <div className="flex justify-between text-xs text-white/70">
          <span>{wardName}</span>
          <span>{new Date().toLocaleDateString("en-IN")}</span>
        </div>
        <p className="text-xs text-slate-400">{districtName} {t.districtAuthority}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs text-amber-400">{t.queuedForDispatch}</span>
        </div>
      </div>
      {submittedIssue && (
        <div className="w-full text-left">
          <CitizenAiEstimateCard
            image={submittedIssue.beforeImage}
            category={submittedIssue.category}
            severity={submittedIssue.severity}
            title={submittedIssue.title}
            description={submittedIssue.description}
            landmark={submittedIssue.landmark}
            extraTimeHours={submittedIssue.extraTimeHours}
            extraTimeLabel={submittedIssue.extraTimeLabel}
            delayReason={submittedIssue.delayReason}
            delayUpdatedBy={submittedIssue.delayUpdatedBy}
          />
        </div>
      )}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 w-full">
        <p className="text-xs text-emerald-700 font-semibold">{t.pointsAddedReceipt}</p>
        <p className="text-xs text-emerald-600 mt-0.5">{t.earnMoreReceipt}</p>
      </div>
      <button onClick={onClose}
        className="w-full py-3 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 transition-colors">
        {t.closeAndViewMap}
      </button>
    </motion.div>
  );
}

// ── Main Drawer ────────────────────────────────────────────────────────────────
export default function ReportDrawer({ existingIssues, onClose, onSubmit, onConfirm, onOpenExisting }: Props) {
  const { user } = useSession();
  const { t, catLabel, statusLabel } = useLanguage();
  const [step, setStep] = useState(1);
  const [locationData, setLocationData] = useState<Step1Data | null>(null);
  const [categoryData, setCategoryData] = useState<Step2Data | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [ticketId] = useState(`#NGR-${Math.floor(8900 + Math.random() * 99)}`);
  const [dismissedDuplicates, setDismissedDuplicates] = useState(false);
  const [submittedIssue, setSubmittedIssue] = useState<MapPinType | null>(null);
  // Full duplicate intercept on submit
  const [pendingSubmitArgs, setPendingSubmitArgs] = useState<{
    title: string;
    description: string;
    imgUrl: string;
    matches: SimilarIssueMatch[];
  } | null>(null);

  // Top-level duplicate detection on location + category (steps 2+)
  const duplicates = locationData && categoryData
    ? findSimilarIssues(
        {
          category: categoryData.category,
          wardName: locationData.wardName,
          landmark: locationData.landmark,
          districtName: locationData.districtName,
          lat: locationData.lat,
          lng: locationData.lng,
        },
        existingIssues,
        { radiusMetres: 300, maxResults: 3 },
      )
    : [];
  const showDuplicateBanner = duplicates.length > 0 && step === 2 && !submitted && !dismissedDuplicates;

  const handleFinalSubmit = (title: string, description: string, imgUrl: string) => {
    if (!locationData || !categoryData) return;

    // Smart duplicate intercept on submit
    const submitDups = findSimilarIssues(
      {
        title,
        description,
        category: categoryData.category,
        wardName: locationData.wardName,
        landmark: locationData.landmark,
        districtName: locationData.districtName,
        lat: locationData.lat,
        lng: locationData.lng,
      },
      existingIssues,
      { radiusMetres: 300, maxResults: 3 },
    );
    if (submitDups.length > 0 && !dismissedDuplicates) {
      setPendingSubmitArgs({ title, description, imgUrl, matches: submitDups });
      return;
    }

    doSubmit(title, description, imgUrl);
  };

  const doSubmit = (title: string, description: string, imgUrl: string) => {
    if (!locationData || !categoryData) return;
    const loc = normalizeWardAndDistrict({
      districtId: locationData.districtId,
      districtName: locationData.districtName,
      wardId: locationData.wardId,
      wardName: locationData.wardName,
      landmark: locationData.landmark,
      lat: locationData.lat,
      lng: locationData.lng,
    });
    const coords = resolveNonOverlappingCoords(
      locationData.lat,
      locationData.lng,
      loc.wardLat,
      loc.wardLng,
      existingIssues,
      existingIssues.length + 1,
    );
    const reporter = user?.name ?? "Ramesh K.";
    const ownerKey = normalizeOwnerKey(user?.mobile);
    const nowIso = new Date().toISOString();
    const landmarkStr = locationData.landmark.trim() || loc.wardName;
    const aiAnalysis = analyzeCivicIssueWithAI({
      image: imgUrl,
      title,
      description,
      category: categoryData.category,
      severity: categoryData.severity,
      rootCause: categoryData.rootCause,
      districtName: loc.districtName,
      wardName: loc.wardName,
      landmark: landmarkStr,
      lat: coords.lat,
      lng: coords.lng,
      confirmations: 0,
    });
    const newIssue: MapPinType = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ticketId,
      category: categoryData.category,
      categoryIcon: CATEGORY_ICON_META[categoryData.category].icon,
      title,
      rootCause: categoryData.rootCause,
      landmark: landmarkStr,
      severity: categoryData.severity,
      status: "submitted",
      confirmations: 0,
      reportedBy: reporter,
      reporterName: reporter,
      reportedByMobile: ownerKey || undefined,
      reporterId: ownerKey ? `cit_${ownerKey}` : undefined,
      reporterPhone: ownerKey || undefined,
      reportedAt: nowIso,
      description,
      x: Math.max(120, Math.min(680, Math.round(400 + (coords.lng - loc.wardLng) * 18000))),
      y: Math.max(80, Math.min(520, Math.round(300 - (coords.lat - loc.wardLat) * 18000))),
      lat: coords.lat,
      lng: coords.lng,
      districtId: loc.districtId,
      districtName: loc.districtName,
      wardId: loc.wardId,
      wardNumber: extractWardNumber(loc.wardName),
      wardName: loc.wardName,
      ward: loc.wardName,
      beforeImage: imgUrl,
      aiAnalysis,
      isMine: true,
      history: [{ at: nowIso, by: reporter, role: "citizen", action: "Issue reported & analyzed by NagaraPulse AI" }],
    };
    onSubmit(newIssue);
    setSubmittedIssue(newIssue);
    setSubmitted(true);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[500] flex"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col z-10"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#0F172A] text-white flex-shrink-0">
          <div>
            <h2 className="font-bold text-base">{t.reportCivicIssue}</h2>
            <p className="text-xs text-white/50">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-3">
            {!submitted && <StepIndicator step={step} />}
            <button onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Duplicate Found Pop-Up Modal — intercepts submission when matching open report exists */}
        <AnimatePresence>
          {pendingSubmitArgs && locationData && categoryData && (
            <motion.div
              className="fixed inset-0 z-[9500] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            >
              <motion.div
                className="bg-white rounded-2xl shadow-2xl border border-amber-200 w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden"
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 14 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
              >
                <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white flex-shrink-0">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                    <Flame size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-base leading-tight">{t.duplicateModalTitle}</p>
                    <p className="text-xs text-amber-100 mt-0.5">
                      {t.duplicateModalSub}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingSubmitArgs(null)}
                    className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
                    aria-label="Close duplicate modal"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {pendingSubmitArgs.matches.map(({ issue, distanceM, matchReason }) => {
                    const tier = getConfirmationTier(issue.confirmations);
                    const catCfg = CATEGORY_CONFIG[issue.category];
                    const statusCfg = STATUS_CONFIG[issue.status];
                    return (
                      <div key={issue.id} className="bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-3.5 space-y-3">
                        {/* Photo + Core Metadata */}
                        <div className="flex items-start gap-3">
                          {issue.beforeImage ? (
                            <img
                              src={issue.beforeImage}
                              alt={issue.title}
                              className="w-20 h-20 rounded-xl object-cover border border-amber-200 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-20 h-20 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-500 flex-shrink-0">
                              <Camera size={20} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <span className="text-[11px] font-mono font-bold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                {issue.ticketId}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                                style={{ color: statusCfg.color, background: statusCfg.bg }}
                              >
                                {statusLabel(issue.status)}
                              </span>
                            </div>
                            <p className="text-sm font-black text-slate-900 leading-snug">{issue.title}</p>
                            <p className="text-xs text-slate-600">
                              📍 {issue.landmark}
                              {distanceM !== undefined ? ` · ${Math.round(distanceM)}m` : ""}
                            </p>
                          </div>
                        </div>

                        {/* Category, Reporter & Hype Count Badges */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                            style={{ color: catCfg.color, background: catCfg.bg }}
                          >
                            {catLabel(issue.category)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-slate-200 text-slate-700">
                            {t.reportedByLabel} <strong>{issue.reportedBy}</strong>
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                            style={{ background: tier.bg, color: tier.color }}
                          >
                            🔥 {issue.confirmations} {t.hypeSupports}
                          </span>
                        </div>

                        <p className="text-[11px] text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1.5 font-medium">
                          {t.matchSignal} {matchReason}
                        </p>

                        {/* Primary Actions */}
                        <div className="space-y-2">
                          {onConfirm && (
                            <button
                              type="button"
                              onClick={() => {
                                onConfirm(issue.id, issue);
                                setPendingSubmitArgs(null);
                                onClose();
                              }}
                              className="w-full py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl text-sm font-bold hover:from-emerald-700 hover:to-emerald-600 transition-all shadow-md shadow-emerald-200 flex items-center justify-center gap-2"
                            >
                              {t.hypeExistingBtn}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPendingSubmitArgs(null);
                              if (onOpenExisting) {
                                onOpenExisting(issue);
                              } else {
                                onClose();
                              }
                            }}
                            className="w-full py-2.5 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
                          >
                            <MessageSquare size={14} /> {t.commentViewCardBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Secondary bypass link at bottom */}
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedDuplicates(true);
                        doSubmit(pendingSubmitArgs.title, pendingSubmitArgs.description, pendingSubmitArgs.imgUrl);
                        setPendingSubmitArgs(null);
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800 underline underline-offset-2 font-medium py-1.5 transition-colors"
                    >
                      {t.submitSeparateAnyway}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Smart duplicate cluster panel */}
        {showDuplicateBanner && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users size={13} className="text-amber-600 flex-shrink-0" />
                <p className="text-xs font-bold text-amber-800">
                  {duplicates.length} similar {categoryData?.category} report{duplicates.length > 1 ? "s" : ""} found nearby
                </p>
              </div>
              <button
                onClick={() => setDismissedDuplicates(true)}
                className="text-amber-500 hover:text-amber-700 transition-colors"
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-1.5">
              {duplicates.map(({ issue, distanceM }) => {
                const tier = getConfirmationTier(issue.confirmations);
                return (
                  <div key={issue.id} className="flex items-center justify-between bg-white rounded-lg px-2.5 py-2 border border-amber-200">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{issue.title}</p>
                      <p className="text-xs text-slate-500">
                        {distanceM !== undefined ? `${Math.round(distanceM)} m away · ` : ""}
                        {issue.ticketId} · by {issue.reportedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <span
                        className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: tier.bg, color: tier.color }}
                      >
                        {issue.confirmations} ✓
                      </span>
                      {issue.confirmations >= 5 && (
                        <TrendingUp size={11} className="text-amber-500" />
                      )}
                      {onConfirm && (
                        <button
                          type="button"
                          onClick={() => { onConfirm(issue.id, issue); onClose(); }}
                          className="px-2 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap"
                        >
                          🔥 Hype Instead
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-amber-700">
              <strong>Hype an existing report</strong> to boost its priority, or dismiss to file a distinct new issue.
            </p>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {submitted && locationData ? (
            <TicketReceipt
              ticketId={ticketId}
              wardName={locationData.wardName}
              districtName={locationData.districtName}
              submittedIssue={submittedIssue}
              onClose={onClose}
            />
          ) : (
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <Step1
                    existingIssues={existingIssues}
                    defaultDistrictId={user?.districtId}
                    defaultWardId={user?.wardId}
                    onNext={(d) => { setLocationData(d); setStep(2); }}
                  />
                </motion.div>
              )}
              {step === 2 && (
                <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <Step2
                    onBack={() => setStep(1)}
                    onNext={(d) => { setCategoryData(d); setStep(3); }}
                  />
                </motion.div>
              )}
              {step === 3 && locationData && categoryData && (
                <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <Step3
                    onBack={() => setStep(2)}
                    onSubmit={handleFinalSubmit}
                    onCategoryDetected={(cat) => setCategoryData((prev) => prev ? { ...prev, category: cat } : prev)}
                    existingIssues={existingIssues}
                    dismissedDuplicates={dismissedDuplicates}
                    onDismissDuplicates={() => setDismissedDuplicates(true)}
                    onHypeExisting={(iss) => {
                      if (onConfirm) {
                        onConfirm(iss.id, iss);
                        onClose();
                      }
                    }}
                    onOpenExisting={(iss) => {
                      if (onOpenExisting) {
                        onOpenExisting(iss);
                      } else {
                        onClose();
                      }
                    }}
                    category={categoryData.category}
                    severity={categoryData.severity}
                    lat={locationData.lat}
                    lng={locationData.lng}
                    landmark={locationData.landmark}
                    wardName={locationData.wardName}
                    districtName={locationData.districtName}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// Local icon helper used in Step3 (re-imported cleanly)
// Camera, Upload, X are imported from lucide-react at the top of the file — no redeclaration needed.

