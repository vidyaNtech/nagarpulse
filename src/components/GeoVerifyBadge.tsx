"use client";
import { MapPin, ShieldCheck, ShieldAlert } from "lucide-react";
import { GEO_FENCE_METRES } from "@/lib/slaUtils";

interface Props {
  verified: boolean;
  distanceM: number;
  compact?: boolean;
}

export default function GeoVerifyBadge({ verified, distanceM, compact = false }: Props) {
  if (compact) {
    return verified ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 border border-emerald-300 text-emerald-700">
        <ShieldCheck size={11} /> On-Site Verified
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-50 border border-red-300 text-red-700">
        <ShieldAlert size={11} /> Location Mismatch
      </span>
    );
  }

  return verified ? (
    <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
      <ShieldCheck size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-xs font-bold text-emerald-800">On-Site Verified</p>
        <p className="text-xs text-emerald-700 mt-0.5">
          Proof submitted <strong>{distanceM} m</strong> from report location
          (within {GEO_FENCE_METRES} m threshold).
        </p>
      </div>
    </div>
  ) : (
    <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
      <ShieldAlert size={15} className="text-red-500 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-xs font-bold text-red-800">Location Mismatch — Flagged</p>
        <p className="text-xs text-red-700 mt-0.5">
          Proof was submitted <strong>{distanceM} m</strong> away from the report pin.
          Exceeds the {GEO_FENCE_METRES} m on-site threshold.
        </p>
      </div>
    </div>
  );
}
