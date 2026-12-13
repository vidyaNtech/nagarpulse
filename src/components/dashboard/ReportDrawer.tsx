"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Camera, Upload, AlertCircle, MapPin as MapPinIcon, Mic, MicOff,
  ChevronRight, ChevronLeft, CheckCircle2, AlertTriangle, Car,
  Zap, Trash2, Droplets, Building2, Loader2, Navigation, Lock,
  Users, TrendingUp,
} from "lucide-react";
import {
  MapPin as MapPinType, IssueCategory, IssueSeverity,
  ROOT_CAUSES, SEVERITY_POINTS,
} from "@/lib/mockData";
import { CATEGORY_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { KARNATAKA_DISTRICTS, Ward, resolveDistrictFromLatLng } from "@/lib/karnatakaData";
import { findNearbyDuplicates, getConfirmationTier } from "@/lib/slaUtils";
import { detectCategoryFromText } from "@/lib/voiceUtils";

interface Props {
  existingIssues: MapPinType[];
  onClose: () => void;
  onSubmit: (issue: MapPinType) => void;
  onConfirm?: (id: string) => void;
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
  const labels = ["Location", "Category", "Photo & Desc"];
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
interface Step1Data { lat: number; lng: number; districtId: string; districtName: string; wardName: string; landmark: string; }

function Step1({ onNext }: { onNext: (d: Step1Data) => void }) {
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [verified, setVerified] = useState(false);
  const [districtId, setDistrictId] = useState("mysuru");
  const [wardId, setWardId] = useState("mys_03");
  const [landmark, setLandmark] = useState("");
  const [resolvedDistrict, setResolvedDistrict] = useState("Mysuru");
  const [resolvedWard, setResolvedWard] = useState("Ward 24 • Kuvempunagar");

  const wards: Ward[] = KARNATAKA_DISTRICTS.find((d) => d.id === districtId)?.wards ?? [];
  const selectedWard = wards.find((w) => w.id === wardId);

  // Update resolved names when dropdowns change
  useEffect(() => {
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    const ward = dist?.wards.find((w) => w.id === wardId);
    if (dist) setResolvedDistrict(dist.name);
    if (ward) {
      setResolvedWard(ward.name);
      setLat(ward.lat);
      setLng(ward.lng);
    }
    setVerified(false);
  }, [districtId, wardId]);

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
        setLat(latitude);
        setLng(longitude);
        const { district, ward } = resolveDistrictFromLatLng(latitude, longitude);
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
    if (lat !== null && lng !== null) setVerified(true);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Step 1 — Location & Target Ward</p>

      {/* GPS button */}
      <button
        type="button"
        onClick={handleGps}
        disabled={gpsLoading}
        className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-70 transition-colors"
      >
        {gpsLoading ? <><Loader2 size={16} className="animate-spin" /> Detecting location…</> : <><Navigation size={16} /> Use My Current GPS Location</>}
      </button>

      {gpsError && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
          <AlertCircle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">{gpsError}</p>
        </div>
      )}

      {/* Manual district + ward */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Or Select Manually</p>
        <select
          value={districtId}
          onChange={(e) => { setDistrictId(e.target.value); setWardId(""); }}
          className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          {KARNATAKA_DISTRICTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select
          value={wardId}
          onChange={(e) => setWardId(e.target.value)}
          className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="">Select Ward</option>
          {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </div>

      {/* Landmark */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Nearby Landmark</label>
        <input
          type="text"
          value={landmark}
          onChange={(e) => setLandmark(e.target.value)}
          placeholder="e.g., Near Kuvempunagar Bus Stand"
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Mini map preview */}
      <div className="relative bg-slate-100 rounded-2xl overflow-hidden h-28 border border-slate-200 flex items-center justify-center">
        <div className="text-center space-y-1">
          <MapPinIcon size={20} className="text-red-500 mx-auto" />
          {lat && lng ? (
            <p className="text-xs font-mono text-slate-600">{lat.toFixed(4)}°N, {lng.toFixed(4)}°E</p>
          ) : (
            <p className="text-xs text-slate-400">Waiting for location…</p>
          )}
          <p className="text-xs text-slate-500">{resolvedDistrict} — {resolvedWard}</p>
        </div>
      </div>

      {/* Verify Location button */}
      {!verified ? (
        <button
          type="button"
          disabled={!lat || !lng || !wardId}
          onClick={handleVerify}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-800 text-white rounded-xl font-semibold text-sm hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Lock size={15} /> Verify Location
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
              <p className="text-xs font-bold text-emerald-800">Location Verified</p>
              <p className="text-xs text-emerald-700">
                Auto-Routing to: <strong>{resolvedDistrict} — {resolvedWard}</strong> Municipal Team
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      <button
        type="button"
        disabled={!verified}
        onClick={() => onNext({ lat: lat!, lng: lng!, districtId, districtName: resolvedDistrict, wardName: resolvedWard, landmark })}
        className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Continue <ChevronRight size={16} />
      </button>
    </div>
  );
}

// ── Step 2 — Category, Root Cause & Severity ───────────────────────────────────
interface Step2Data { category: IssueCategory; rootCause: string; severity: IssueSeverity; }

function Step2({ onNext, onBack }: { onNext: (d: Step2Data) => void; onBack: () => void; }) {
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [rootCause, setRootCause] = useState("");
  const [severity, setSeverity] = useState<IssueSeverity | null>(null);
  const rootCauses = category ? ROOT_CAUSES[category] : [];

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Step 2 — Category, Root Cause & Severity</p>

      {/* Category grid */}
      <div>
        <p className="text-xs text-slate-600 font-medium mb-2">Issue Category</p>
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
                {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Root cause chips */}
      <AnimatePresence>
        {category && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            <p className="text-xs text-slate-600 font-medium">Root Cause</p>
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
        <p className="text-xs text-slate-600 font-medium mb-2">Severity</p>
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
                {sev}
                <span className="text-xs tabular-nums font-semibold">+{SEVERITY_POINTS[sev]}pts</span>
              </button>
            );
          })}
        </div>
        {severity && (
          <p className="text-xs text-emerald-600 font-semibold mt-2">
            🏅 Earn up to <strong>{SEVERITY_POINTS[severity]} civic points</strong> upon resolution
          </p>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex items-center gap-1 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-slate-50">
          <ChevronLeft size={15} /> Back
        </button>
        <button type="button" disabled={!category || !rootCause || !severity}
          onClick={() => onNext({ category: category!, rootCause, severity: severity! })}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Continue <ChevronRight size={16} />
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
  category: IssueCategory;
  severity: IssueSeverity;
  lat: number;
  lng: number;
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

function Step3({ onBack, onSubmit, onCategoryDetected, category, severity, lat, lng, wardName, districtName }: Step3Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "kn-IN" | "hi-IN">("en-IN");
  const [speechSupported, setSpeechSupported] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [detectedCategory, setDetectedCategory] = useState<IssueCategory | null>(null);
  const [dismissedDetection, setDismissedDetection] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    setSpeechSupported(supported);
  }, []);

  const handleCapture = () => {
    setPreview("https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80");
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setPreview(URL.createObjectURL(file));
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
      setDescription((prev) => {
        const newDescription = prev ? prev + " " + transcript : transcript;
        const detected = detectCategoryFromText(newDescription);
        if (detected && detected !== category) {
          setDetectedCategory(detected);
          setDismissedDetection(false);
        }
        onCategoryDetected?.(detected ?? category);
        return newDescription;
      });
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
    }, 1400);
  };

  const stamp = `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
  const ts = new Date().toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Step 3 — Photo Evidence & Description</p>

      {/* Photo zone */}
      {!preview ? (
        <div className="border-2 border-dashed border-slate-300 rounded-2xl p-7 flex flex-col items-center gap-3 bg-slate-50 hover:border-emerald-400 transition-colors">
          <div className="text-slate-400"><Camera size={28} /></div>
          <p className="text-sm font-semibold text-slate-700">Add Photo Evidence</p>
          <p className="text-xs text-slate-500">GPS + timestamp auto-stamped on image</p>
          <div className="flex gap-2">
            <button type="button" onClick={handleCapture}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors">
              <Camera size={14} /> Capture
            </button>
            <button type="button" onClick={() => fileRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors">
              <Upload size={14} /> Upload
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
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
              <span className="text-emerald-400 text-xs font-semibold">{wardName} · Verified</span>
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
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Issue Title</label>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder={`${CATEGORY_CONFIG[category].label} issue…`}
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Description + Voice */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Description</label>
          <div className="flex items-center gap-1.5">
            {/* Language selector */}
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as "en-IN" | "kn-IN" | "hi-IN")}
              className="text-xs border border-slate-200 rounded-lg px-1.5 py-1 bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="en-IN">EN</option>
              <option value="kn-IN">ಕನ್ನಡ</option>
              <option value="hi-IN">हिं</option>
            </select>

            {/* Mic button */}
            {speechSupported === false ? (
              <span className="flex items-center gap-1 text-xs text-slate-400 border border-slate-200 rounded-full px-2 py-1">
                <MicOff size={11} /> Not supported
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
                  <><span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> Recording…</>
                ) : (
                  <><Mic size={12} /> Voice</>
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
          placeholder="Describe the issue, its impact, and urgency…"
          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
        />
        {/* Auto-detected category chip */}
        {detectedCategory && !dismissedDetection && (
          <div className="mt-2 flex items-center gap-2 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 flex-wrap">
            <span className="text-xs text-sky-700 font-semibold">
              🤖 Auto-detected category:{" "}
              <span className="font-black capitalize">{CATEGORY_CONFIG[detectedCategory].label}</span>
              {" "}— Override?
            </span>
            <button
              type="button"
              onClick={() => {
                onCategoryDetected?.(detectedCategory);
                setDismissedDetection(true);
              }}
              className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 transition-colors"
            >
              ✓ Use
            </button>
            <button
              type="button"
              onClick={() => setDismissedDetection(true)}
              className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-600 text-xs font-semibold hover:bg-sky-100 transition-colors"
            >
              ✗ Keep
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
          <p className="text-xs font-bold text-sky-800">Auto-Routing</p>
          <p className="text-xs text-sky-700">
            Issue assigned to: <strong>{districtName} — {wardName}</strong> Municipal Team
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex items-center gap-1 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-slate-50">
          <ChevronLeft size={15} /> Back
        </button>
        <button type="button" onClick={handleSubmit} disabled={submitting}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-70 shadow-md shadow-emerald-200 transition-all"
        >
          {submitting
            ? <><Loader2 size={15} className="animate-spin" /> Submitting…</>
            : <><CheckCircle2 size={15} /> Submit Report</>}
        </button>
      </div>
    </div>
  );
}

// ── Ticket Receipt ─────────────────────────────────────────────────────────────
function TicketReceipt({ ticketId, wardName, districtName, onClose }: {
  ticketId: string; wardName: string; districtName: string; onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center text-center space-y-4 py-4"
    >
      <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
        <CheckCircle2 size={32} className="text-emerald-600" />
      </div>
      <div>
        <p className="text-lg font-black text-slate-900">Report Submitted!</p>
        <p className="text-sm text-slate-500 mt-1">Your civic report has been registered</p>
      </div>
      <div className="bg-[#0F172A] text-white rounded-2xl p-4 w-full text-left space-y-2">
        <p className="text-xs text-white/50 uppercase tracking-wide">Official Ticket Receipt</p>
        <p className="text-xl font-black text-emerald-400 font-mono">{ticketId}</p>
        <div className="flex justify-between text-xs text-white/70">
          <span>{wardName}</span>
          <span>{new Date().toLocaleDateString("en-IN")}</span>
        </div>
        <p className="text-xs text-slate-400">{districtName} Municipal Corporation</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs text-amber-400">Under Review — Field inspection within 48h</span>
        </div>
      </div>
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 w-full">
        <p className="text-xs text-emerald-700 font-semibold">🏅 +50 Civic Points added to your account</p>
        <p className="text-xs text-emerald-600 mt-0.5">Earn more when the issue is resolved!</p>
      </div>
      <button onClick={onClose}
        className="w-full py-3 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 transition-colors">
        Close & View on Map
      </button>
    </motion.div>
  );
}

// ── Main Drawer ────────────────────────────────────────────────────────────────
export default function ReportDrawer({ existingIssues, onClose, onSubmit, onConfirm }: Props) {
  const [step, setStep] = useState(1);
  const [locationData, setLocationData] = useState<Step1Data | null>(null);
  const [categoryData, setCategoryData] = useState<Step2Data | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [ticketId] = useState(`#NGR-${Math.floor(8900 + Math.random() * 99)}`);
  const [dismissedDuplicates, setDismissedDuplicates] = useState(false);

  // Smart duplicate detection: runs after Step 2 when we know location + category
  const duplicates = locationData && categoryData
    ? findNearbyDuplicates(locationData.lat, locationData.lng, categoryData.category, existingIssues, 600, 3)
    : [];
  const showDuplicateBanner = duplicates.length > 0 && step >= 2 && !submitted && !dismissedDuplicates;

  const handleFinalSubmit = (title: string, description: string, imgUrl: string) => {
    if (!locationData || !categoryData) return;
    const newIssue: MapPinType = {
      id: Date.now().toString(),
      ticketId,
      category: categoryData.category,
      title,
      rootCause: categoryData.rootCause,
      landmark: locationData.landmark || locationData.wardName,
      severity: categoryData.severity,
      status: "submitted",
      confirmations: 0,
      reportedBy: "Ramesh K.",
      reportedAt: new Date().toISOString(),
      description,
      x: 300 + Math.random() * 100,
      y: 200 + Math.random() * 100,
      lat: locationData.lat,
      lng: locationData.lng,
      districtId: locationData.districtId,
      districtName: locationData.districtName,
      wardName: locationData.wardName,
      beforeImage: imgUrl,
      isMine: true,
    };
    onSubmit(newIssue);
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
            <h2 className="font-bold text-base">Report Civic Issue</h2>
            <p className="text-xs text-white/50">Karnataka Municipal Governance</p>
          </div>
          <div className="flex items-center gap-3">
            {!submitted && <StepIndicator step={step} />}
            <button onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Smart duplicate cluster panel */}
        {showDuplicateBanner && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users size={13} className="text-amber-600 flex-shrink-0" />
                <p className="text-xs font-bold text-amber-800">
                  {duplicates.length} nearby {categoryData?.category} report{duplicates.length > 1 ? "s" : ""} found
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
                      <p className="text-xs text-slate-500">{distanceM} m away · {issue.ticketId}</p>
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
                          onClick={() => { onConfirm(issue.id); onClose(); }}
                          className="px-2 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap"
                        >
                          Confirm This Instead
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-amber-700">
              <strong>Confirm an existing report</strong> to boost its priority, or dismiss to file a distinct new issue.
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
              onClose={onClose}
            />
          ) : (
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <Step1 onNext={(d) => { setLocationData(d); setStep(2); }} />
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
                    category={categoryData.category}
                    severity={categoryData.severity}
                    lat={locationData.lat}
                    lng={locationData.lng}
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

