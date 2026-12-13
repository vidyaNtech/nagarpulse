"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin as MapPinType } from "@/lib/mockData";
import { STATUS_CONFIG, CATEGORY_CONFIG, SEVERITY_CONFIG } from "@/lib/categoryConfig";
import { MapFilters } from "./MapFilterBar";

// Fix default icon path broken by webpack
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ── Category icon — renders as a coloured circle with a letter abbreviation ──
// Using text abbreviations instead of emoji inside SVG because emoji rendering
// inside <text> elements is unreliable across OS/browser combos.
const CAT_ABBR: Record<MapPinType["category"], string> = {
  pothole:     "PH",
  traffic:     "TR",
  streetlight: "SL",
  waste:       "WA",
  drainage:    "DR",
  flyover:     "FO",
};

function makePinSvg(ringColor: string, bgColor: string, abbr: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="46" viewBox="0 0 38 46">
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.25)"/>
  </filter>
  <circle cx="19" cy="19" r="17" fill="white" stroke="${ringColor}" stroke-width="3" filter="url(#sh)"/>
  <circle cx="19" cy="19" r="11" fill="${bgColor}"/>
  <text x="19" y="23.5" text-anchor="middle" font-size="9" font-family="Arial,sans-serif" font-weight="800" fill="${ringColor}">${abbr}</text>
  <polygon points="19,36 13,27 25,27" fill="${ringColor}"/>
</svg>`.trim();
}

function makeIcon(issue: MapPinType): L.DivIcon {
  const statusCfg = STATUS_CONFIG[issue.status];
  const catCfg = CATEGORY_CONFIG[issue.category];
  const abbr = CAT_ABBR[issue.category];
  const svg = makePinSvg(statusCfg.ring, catCfg.bg, abbr);

  const badge =
    issue.confirmations > 5
      ? `<div style="position:absolute;top:-4px;right:-6px;background:#0f172a;color:white;border-radius:999px;font-size:9px;font-weight:800;padding:1px 4px;min-width:16px;text-align:center;line-height:1.6;">${issue.confirmations}</div>`
      : "";

  return L.divIcon({
    html: `<div style="position:relative;width:38px;height:46px;">${svg}${badge}</div>`,
    className: "",
    iconSize: [38, 46],
    iconAnchor: [19, 46],
    popupAnchor: [0, -48],
  });
}

function makePopupHtml(issue: MapPinType): string {
  const statusCfg = STATUS_CONFIG[issue.status];
  const catCfg = CATEGORY_CONFIG[issue.category];
  const sevCfg = SEVERITY_CONFIG[issue.severity];
  const thumb = issue.beforeImage
    ? `<img src="${issue.beforeImage}" alt="" style="width:100%;height:80px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />`
    : "";
  return `<div style="font-family:Inter,sans-serif;width:230px;padding:4px 0;">
  ${thumb}
  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;">
    <span style="background:${catCfg.bg};color:${catCfg.color};padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;">${catCfg.label}</span>
    <span style="background:${sevCfg.bg};color:${sevCfg.color};padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;">${sevCfg.label}</span>
  </div>
  <p style="font-weight:700;font-size:13px;color:#0f172a;margin:0 0 3px;line-height:1.3;">${issue.title}</p>
  <p style="font-size:11px;color:#64748b;margin:0 0 6px;">📍 ${issue.landmark}</p>
  <div style="display:flex;align-items:center;justify-content:space-between;">
    <span style="background:${statusCfg.bg};color:${statusCfg.color};padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;">${statusCfg.label}</span>
    <span style="font-size:10px;color:#64748b;">👍 ${issue.confirmations}</span>
  </div>
  <div style="margin-top:6px;font-size:10px;color:#94a3b8;font-family:monospace;">${issue.ticketId}</div>
</div>`;
}

interface Props {
  issues: MapPinType[];
  filters: MapFilters;
  flyTarget: { lat: number; lng: number; zoom: number } | null;
  onPinClick: (issue: MapPinType) => void;
}

export default function LeafletMap({ issues, filters, flyTarget, onPinClick }: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Filter logic ─────────────────────────────────────────────────────────
  const q = filters.search.toLowerCase();
  const filtered = issues.filter((issue) => {
    // Status filter
    if (filters.status === "critical") {
      if (issue.severity !== "critical" && issue.severity !== "high") return false;
    } else if (filters.status === "work_in_progress") {
      if (issue.status !== "work_in_progress" && issue.status !== "pending_approval") return false;
    } else if (filters.status === "resolved") {
      if (issue.status !== "resolved") return false;
    } else if (filters.status === "mine") {
      if (!issue.isMine) return false;
    }
    // Category filter
    if (filters.category && issue.category !== filters.category) return false;
    // Ward filter
    if (filters.ward && issue.wardName !== filters.ward) return false;
    // Search filter
    if (q) {
      const haystack = `${issue.title} ${issue.landmark} ${issue.description} ${issue.ticketId}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  // ── Init map once ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.3098, 76.6553],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // ── Sync markers whenever filtered issues change ──────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const filteredIds = new Set(filtered.map((i) => i.id));

    // Remove stale markers
    markersRef.current.forEach((marker, id) => {
      if (!filteredIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    });

    // Add / update markers
    filtered.forEach((issue) => {
      if (markersRef.current.has(issue.id)) return;
      const icon = makeIcon(issue);
      const marker = L.marker([issue.lat, issue.lng], { icon })
        .addTo(map)
        .bindPopup(makePopupHtml(issue), { maxWidth: 260 });
      marker.on("click", () => { onPinClick(issue); marker.openPopup(); });
      markersRef.current.set(issue.id, marker);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered.map((i) => i.id).join(","), onPinClick]);

  // ── FlyTo ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !flyTarget) return;
    mapRef.current.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom, {
      duration: 1.4,
      easeLinearity: 0.25,
    });
  }, [flyTarget]);

  // ── Invalidate size on container resize (draggable panel) ────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(() => mapRef.current?.invalidateSize());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ height: "100%", width: "100%" }}
      aria-label="Karnataka Ward Map"
    />
  );
}
