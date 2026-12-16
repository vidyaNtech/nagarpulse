"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, CheckCircle2, ChevronDown, Loader2, RotateCcw } from "lucide-react";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { KARNATAKA_DISTRICTS, Ward } from "@/lib/karnatakaData";

interface Props {
  lang: Language;
  defaultDistrictId?: string;
  defaultWardId?: string;
  onWardSelect?: (districtId: string, districtName: string, wardId: string, wardName: string, lat?: number, lng?: number) => void;
}

export default function WardDetector({ lang, defaultDistrictId = "", defaultWardId = "", onWardSelect }: Props) {
  const t = translations[lang];
  const [detecting, setDetecting] = useState(false);
  const [selectedDistrictId, setSelectedDistrictId] = useState(defaultDistrictId);
  const [selectedWardId, setSelectedWardId] = useState(defaultWardId);
  const [gpsVerified, setGpsVerified] = useState(false);
  const [gpsError, setGpsError] = useState(false);

  const selectedDistrict = KARNATAKA_DISTRICTS.find((d) => d.id === selectedDistrictId);
  const wards: Ward[] = selectedDistrict?.wards ?? [];
  const selectedWard = wards.find((w) => w.id === selectedWardId);

  // If defaults were provided, fire onWardSelect immediately on first render
  // so the parent has the values even before the user interacts
  const [defaultFired, setDefaultFired] = useState(false);
  if (!defaultFired && defaultDistrictId && defaultWardId) {
    setDefaultFired(true);
    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === defaultDistrictId);
    const ward = dist?.wards.find((w) => w.id === defaultWardId);
    if (dist && ward) onWardSelect?.(dist.id, dist.name, ward.id, ward.name, ward.lat, ward.lng);
  }

  const handleDistrictChange = (distId: string) => {
    setSelectedDistrictId(distId);
    setSelectedWardId("");
    setGpsVerified(false);
    setGpsError(false);
  };

  const handleWardChange = (wardId: string) => {
    setSelectedWardId(wardId);
    setGpsVerified(false);
    if (!selectedDistrict) return;
    const ward = selectedDistrict.wards.find((w) => w.id === wardId);
    if (ward) onWardSelect?.(selectedDistrict.id, selectedDistrict.name, ward.id, ward.name, ward.lat, ward.lng);
  };

  const handleDetect = () => {
    setDetecting(true);
    setGpsVerified(false);
    setGpsError(false);

    const finalize = (distId: string, wardId: string) => {
      setSelectedDistrictId(distId);
      setSelectedWardId(wardId);
      setDetecting(false);
      setGpsVerified(true);
      const dist = KARNATAKA_DISTRICTS.find((d) => d.id === distId)!;
      const ward = dist.wards.find((w) => w.id === wardId)!;
      onWardSelect?.(dist.id, dist.name, ward.id, ward.name, ward.lat, ward.lng);
    };

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude: lat, longitude: lng } = pos.coords;
          let best = Infinity;
          let bestDist = KARNATAKA_DISTRICTS[0];
          let bestWard = KARNATAKA_DISTRICTS[0].wards[0];
          for (const d of KARNATAKA_DISTRICTS) {
            for (const w of d.wards) {
              const dist = Math.hypot(lat - w.lat, lng - w.lng);
              if (dist < best) { best = dist; bestDist = d; bestWard = w; }
            }
          }
          finalize(bestDist.id, bestWard.id);
        },
        () => {
          setDetecting(false);
          setGpsError(true);
        },
        { timeout: 6000 }
      );
    } else {
      setDetecting(false);
      setGpsError(true);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
          {t.districtAndWard}
        </label>
        {/* GPS button — top-level, always accessible */}
        <button
          type="button"
          onClick={handleDetect}
          disabled={detecting}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border ${
            gpsVerified
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : gpsError
              ? "bg-red-50 border-red-200 text-red-600"
              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700"
          } disabled:opacity-50`}
          aria-label="Detect my ward via GPS"
        >
          {detecting ? (
            <Loader2 size={12} className="animate-spin" />
          ) : gpsVerified ? (
            <CheckCircle2 size={12} />
          ) : gpsError ? (
            <RotateCcw size={12} />
          ) : (
            <MapPin size={12} />
          )}
          {detecting ? t.locating : gpsVerified ? t.gpsVerified : gpsError ? t.retryGps : t.useGps}
        </button>
      </div>

      {/* GPS error hint */}
      <AnimatePresence>
        {gpsError && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-xs text-red-500 font-medium"
          >
            Location access denied. Please select your district and ward manually.
          </motion.p>
        )}
      </AnimatePresence>

      {/* District dropdown */}
      <div className="relative">
        <select
          value={selectedDistrictId}
          onChange={(e) => handleDistrictChange(e.target.value)}
          className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 pr-8 cursor-pointer"
          aria-label="Select District"
        >
          <option value="">{t.selectDistrict}</option>
          {KARNATAKA_DISTRICTS.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      </div>

      {/* Ward dropdown — shown after district selected */}
      <AnimatePresence>
        {selectedDistrictId && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="relative">
              <select
                value={selectedWardId}
                onChange={(e) => handleWardChange(e.target.value)}
                className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 pr-8 cursor-pointer"
                aria-label="Select Ward"
              >
                <option value="">{t.ward}</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GPS-verified badge */}
      <AnimatePresence>
        {gpsVerified && selectedWard && selectedDistrict && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
          >
            <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0" />
            <span className="text-xs font-semibold text-emerald-700">{selectedWard.name}</span>
            <span className="text-xs text-slate-500">· {selectedDistrict.name}</span>
            <span className="ml-auto text-xs text-emerald-500 italic">GPS verified</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
