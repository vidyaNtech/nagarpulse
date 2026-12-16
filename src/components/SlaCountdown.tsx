"use client";
import { useEffect, useState } from "react";
import { Clock, AlertTriangle, Flame } from "lucide-react";
import { MapPin } from "@/lib/mockData";
import { getSlaInfo, SlaStatus } from "@/lib/slaUtils";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  issue: MapPin;
  simOffset?: number;
  compact?: boolean;
}

const ICONS: Record<SlaStatus, React.ReactNode> = {
  on_track: <Clock    size={11} />,
  at_risk:  <AlertTriangle size={11} />,
  breached: <Flame    size={11} />,
};

export default function SlaCountdown({ issue, simOffset = 0, compact = false }: Props) {
  const { slaLabel, formatRemaining } = useLanguage();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const sla = getSlaInfo(issue, simOffset);
  if (!sla) return null;

  const icon  = ICONS[sla.status];
  const localizedStatus = slaLabel(sla.status);
  const label = formatRemaining(sla.remainingMs);

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border"
        style={{ color: sla.color, background: sla.bg, borderColor: sla.ring }}
        title={`SLA ${localizedStatus} · ${label}`}
      >
        {icon}
        <span className="whitespace-nowrap">{localizedStatus} · {label}</span>
      </span>
    );
  }

  return (
    <div
      className="rounded-xl border px-3 py-2 space-y-1.5"
      style={{ borderColor: sla.ring, background: sla.bg }}
    >
      <div className="flex items-center justify-between">
        <span
          className="flex items-center gap-1.5 text-xs font-bold"
          style={{ color: sla.color }}
        >
          {icon} SLA: {localizedStatus}
        </span>
        <span className="text-xs font-semibold tabular-nums" style={{ color: sla.color }}>
          {label}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${sla.pctElapsed}%`,
            background: sla.color,
            opacity: 0.8,
          }}
        />
      </div>
    </div>
  );
}
