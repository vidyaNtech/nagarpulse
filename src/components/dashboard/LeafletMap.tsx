"use client";
import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin as MapPinType, IssueCategory } from "@/lib/mockData";
import { STATUS_CONFIG, CATEGORY_CONFIG } from "@/lib/categoryConfig";
import { useIssues } from "@/lib/issueStore";
import { isValidLatLng } from "@/lib/issueUtils";
import { MapFilters, filterIssues } from "@/lib/issueFilters";

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Crisp vector category icon paths (16x16 coordinate space) rendered inside each map pin
const CATEGORY_ICON_SVG: Record<IssueCategory, (stroke: string) => string> = {
  pothole: (stroke) =>
    `<path d="M8 2.2L1.8 13h12.4L8 2.2z" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/><line x1="8" y1="6.3" x2="8" y2="9.4" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.4" r="0.8" fill="${stroke}"/>`,
  traffic: (stroke) =>
    `<path d="M3 9.5l1.1-3.5A1.2 1.2 0 0 1 5.2 5h5.6a1.2 1.2 0 0 1 1.1.9L13 9.5" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/><rect x="2.2" y="9" width="11.6" height="3.2" rx="1" fill="none" stroke="${stroke}" stroke-width="1.5"/><circle cx="4.6" cy="10.6" r="0.7" fill="${stroke}"/><circle cx="11.4" cy="10.6" r="0.7" fill="${stroke}"/>`,
  streetlight: (stroke) =>
    `<polygon points="9,1.8 3.6,8.8 7.8,8.8 7,14.2 12.4,7.2 8.2,7.2" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`,
  waste: (stroke) =>
    `<path d="M3.5 4.8h9M6 4.8V3.2h4v1.6M4.5 4.8l.7 8h5.6l.7-8" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  drainage: (stroke) =>
    `<path d="M8 2.2C8 2.2 3.8 7 3.8 10a4.2 4.2 0 0 0 8.4 0C12.2 7 8 2.2 8 2.2z" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`,
  flyover: (stroke) =>
    `<path d="M2.2 12.5h11.6M3.5 12.5V6.5h9v6M5.8 6.5V4h4.4v2.5M6.2 9.2h1.2M8.6 9.2h1.2" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
};

function makePinSvg(ringColor: string, bgColor: string, iconColor: string, category: IssueCategory): string {
  const iconSvg = (CATEGORY_ICON_SVG[category] ?? CATEGORY_ICON_SVG.pothole)(iconColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="46" viewBox="0 0 38 46">
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.25)"/>
  </filter>
  <circle cx="19" cy="19" r="17" fill="white" stroke="${ringColor}" stroke-width="3" filter="url(#sh)"/>
  <circle cx="19" cy="19" r="11.5" fill="${bgColor}"/>
  <g transform="translate(11, 11)">${iconSvg}</g>
  <polygon points="19,37 13,28 25,28" fill="${ringColor}"/>
</svg>`.trim();
}

function makeIcon(issue: MapPinType, isHighlighted: boolean): L.DivIcon {
  const statusCfg = STATUS_CONFIG[issue.status] ?? STATUS_CONFIG.submitted;
  const catCfg = CATEGORY_CONFIG[issue.category] ?? CATEGORY_CONFIG.pothole;
  const svg = makePinSvg(statusCfg.ring, catCfg.bg, catCfg.color, issue.category);
  const pulseRing = isHighlighted
    ? `<div class="np-marker-pulse-ring" style="position:absolute;top:1px;left:1px;width:36px;height:36px;border-radius:999px;border:3px solid #10b981;background:rgba(16,185,129,0.22);pointer-events:none;"></div>`
    : "";
  const badge = issue.confirmations > 5
    ? `<div style="position:absolute;top:-4px;right:-6px;background:#0f172a;color:white;border-radius:999px;font-size:9px;font-weight:800;padding:1px 4px;min-width:16px;text-align:center;line-height:1.6;">${issue.confirmations}</div>`
    : "";
  return L.divIcon({
    html: `<div class="${isHighlighted ? "np-marker-pop" : ""}" style="position:relative;width:38px;height:46px;">${pulseRing}${svg}${badge}</div>`,
    className: "",
    iconSize: [38, 46],
    iconAnchor: [19, 46],
  });
}

interface Props {
  issues?: MapPinType[];
  filters?: MapFilters;
  preFiltered?: boolean;
  flyTarget: { lat: number; lng: number; zoom: number; key?: number } | null;
  onPinClick: (issue: MapPinType) => void;
  highlightedIssueId?: string | null;
}

interface MarkerEntry {
  marker: L.Marker;
  signature: string;
}

export default function LeafletMap({
  issues: propIssues,
  filters,
  preFiltered = false,
  flyTarget,
  onPinClick,
  highlightedIssueId,
}: Props) {
  const { issues: storeIssues, lastSubmittedIssueId } = useIssues();
  const liveIssues = propIssues ?? storeIssues;
  const activeHighlightId = highlightedIssueId ?? lastSubmittedIssueId;

  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const latestIssueRef = useRef<Map<string, MapPinType>>(new Map());
  const onPinClickRef = useRef(onPinClick);
  onPinClickRef.current = onPinClick;
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const valid = liveIssues.filter((issue) => isValidLatLng(issue.lat, issue.lng));
    if (preFiltered || !filters) return valid;
    return filterIssues(valid, filters);
  }, [liveIssues, preFiltered, filters]);

  // Init map once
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
    return () => {
      markersRef.current.clear();
      latestIssueRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync markers reactively whenever filtered issues or highlight state changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const filteredIds = new Set(filtered.map((i) => i.id));
    markersRef.current.forEach((entry, id) => {
      if (!filteredIds.has(id)) {
        map.removeLayer(entry.marker);
        markersRef.current.delete(id);
        latestIssueRef.current.delete(id);
      }
    });

    filtered.forEach((issue) => {
      const isHighlighted = activeHighlightId === issue.id;
      const signature = `${issue.status}|${issue.category}|${issue.severity}|${issue.confirmations}|${issue.lat}|${issue.lng}|${isHighlighted ? 1 : 0}`;
      latestIssueRef.current.set(issue.id, issue);

      const existing = markersRef.current.get(issue.id);
      if (existing) {
        if (existing.signature !== signature) {
          existing.marker.setLatLng([issue.lat, issue.lng]);
          existing.marker.setIcon(makeIcon(issue, isHighlighted));
          existing.marker.setZIndexOffset(isHighlighted ? 1000 : 0);
          existing.signature = signature;
        }
        return;
      }

      const icon = makeIcon(issue, isHighlighted);
      const marker = L.marker([issue.lat, issue.lng], {
        icon,
        zIndexOffset: isHighlighted ? 1000 : 0,
      }).addTo(map);
      marker.on("click", () => {
        const latest = latestIssueRef.current.get(issue.id) ?? issue;
        onPinClickRef.current(latest);
      });
      markersRef.current.set(issue.id, { marker, signature });
    });
  }, [filtered, activeHighlightId]);

  // FlyTo
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    if (!isValidLatLng(flyTarget.lat, flyTarget.lng)) return;
    map.stop();
    map.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom, {
      duration: 1.1,
      easeLinearity: 0.25,
    });
  }, [flyTarget]);

  // Invalidate on resize
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(() => mapRef.current?.invalidateSize());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} style={{ height: "100%", width: "100%" }} aria-label="Karnataka Ward Map" />
  );
}
