import { AiIssueAnalysis, IssueCategory, IssuePriority, MapPin } from "./mockData";
import { analyzeCivicIssueWithAI, extractWardNumber } from "./aiAnalyzer";
import {
  CATEGORY_I18N,
  PRIORITY_I18N,
  WorkOrderLang,
  getWorkOrderCopy,
  translateMaterialName,
  translatePermanentFix,
  translateProblemSummary,
  translateWorkforceRole,
} from "./workOrderI18n";

export interface WorkOrderPdfInput {
  ticketId: string;
  title: string;
  description?: string;
  category: IssueCategory;
  priority: IssuePriority;
  districtName: string;
  wardNumber?: string;
  wardName: string;
  landmark: string;
  lat: number;
  lng: number;
  deadline: string;
  beforeImage?: string;
  subordinateName: string;
  subordinateEmpId?: string;
  subordinateMobile?: string;
  authorityName: string;
  authorityEmpId?: string;
  instructions?: string;
  magicLink: string;
  aiAnalysis?: AiIssueAnalysis;
  lang?: WorkOrderLang;
}

const PDF_W_PT = 595.28; // A4 width in points
const PDF_H_PT = 841.89; // A4 height in points
const CANVAS_W = 1240;   // 150 DPI A4
const CANVAS_H = 1754;
const FONT_STACK = "'Plus Jakarta Sans', 'Noto Sans Kannada', 'Noto Sans Devanagari', 'Segoe UI', system-ui, sans-serif";

function cleanTicketFileSlug(ticketId: string): string {
  return ticketId.replace(/^#/, "").replace(/[^A-Za-z0-9_-]+/g, "_");
}

function loadImageClean(src: string, timeoutMs = 3500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    let settled = false;
    const done = (res: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      clearTimeout(timer);
      done(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6,
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let curr = "";
  for (const word of words) {
    const test = curr ? `${curr} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      curr = test;
    } else {
      if (curr) lines.push(curr);
      curr = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (curr && lines.length < maxLines) lines.push(curr);
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      lines[maxLines - 1] = `${last.slice(0, -3)}…`;
    }
  }
  return lines;
}

interface PdfLinkRect {
  x: number;
  y: number;
  w: number;
  h: number;
  url: string;
}

function buildPdfFromJpegCanvas(
  jpegBytes: Uint8Array,
  imgW: number,
  imgH: number,
  links: PdfLinkRect[],
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteLen = 0;
  const offsets: number[] = [0];

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLen += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  // Header
  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Link annotation objects start at object ID 6
  const annotObjIds = links.map((_, idx) => 6 + idx);
  const annotsRefList =
    annotObjIds.length > 0 ? `/Annots [${annotObjIds.map((id) => `${id} 0 R`).join(" ")}]` : "";

  const startObj = (id: number) => {
    offsets[id] = byteLen;
    pushStr(`${id} 0 obj\n`);
  };

  // 1: Catalog
  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W_PT.toFixed(2)} ${PDF_H_PT.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R ${annotsRefList} >>\nendobj\n`,
  );

  // 4: Image XObject
  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // 5: Page Content Stream
  const contentStream = `q\n${PDF_W_PT.toFixed(2)} 0 0 ${PDF_H_PT.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // 6+: Link Annotations
  const scaleX = PDF_W_PT / CANVAS_W;
  const scaleY = PDF_H_PT / CANVAS_H;
  links.forEach((lnk, idx) => {
    const objId = 6 + idx;
    const x1 = (lnk.x * scaleX).toFixed(2);
    const y2 = (PDF_H_PT - lnk.y * scaleY).toFixed(2);
    const x2 = ((lnk.x + lnk.w) * scaleX).toFixed(2);
    const y1 = (PDF_H_PT - (lnk.y + lnk.h) * scaleY).toFixed(2);
    const escapedUrl = lnk.url.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    startObj(objId);
    pushStr(
      `<< /Type /Annot /Subtype /Link /Rect [${x1} ${y1} ${x2} ${y2}] /Border [0 0 0] /A << /Type /Action /S /URI /URI (${escapedUrl}) >> >>\nendobj\n`,
    );
  });

  // Cross-reference table
  const xrefStart = byteLen;
  const totalObjs = 5 + links.length + 1;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  const merged = new Uint8Array(byteLen);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

function base64DataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function renderWorkOrderCanvas(
  input: WorkOrderPdfInput,
  includeBeforeImg: boolean,
): Promise<{ canvas: HTMLCanvasElement; links: PdfLinkRect[] }> {
  const lang: WorkOrderLang = input.lang ?? "en";
  const c = getWorkOrderCopy(lang);
  const wardNo = input.wardNumber ?? extractWardNumber(input.wardName);
  const ai =
    input.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: input.beforeImage,
      title: input.title,
      description: input.description ?? "",
      category: input.category,
      severity: input.priority === "critical_sla" ? "critical" : input.priority === "urgent" ? "high" : "medium",
      districtName: input.districtName,
      wardName: input.wardName,
      landmark: input.landmark,
      lat: input.lat,
      lng: input.lng,
    });

  const fullMagicLink =
    typeof window !== "undefined" && input.magicLink.startsWith("/")
      ? `${window.location.origin}${input.magicLink}`
      : input.magicLink;
  const mapsUrl = `https://www.google.com/maps?q=${input.lat.toFixed(5)},${input.lng.toFixed(5)}`;
  const catText = CATEGORY_I18N[input.category]?.[lang] ?? input.category.toUpperCase();
  const prioText = PRIORITY_I18N[input.priority]?.[lang] ?? input.priority.toUpperCase();
  const problemTitle = translateProblemSummary(
    { category: input.category, title: input.title, landmark: input.landmark, wardName: input.wardName },
    lang,
  );
  const permFix = translatePermanentFix(
    input.category,
    input.landmark,
    input.wardName,
    input.districtName,
    ai.permanentFixPlan,
    lang,
  );

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d")!;
  const links: PdfLinkRect[] = [];

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Outer subtle border
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, CANVAS_W - 48, CANVAS_H - 48);

  // ── 1. Municipal Header Banner ─────────────────────────────────────────────
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(24, 24, CANVAS_W - 48, 178);
  ctx.fillStyle = "#10B981";
  ctx.fillRect(24, 194, CANVAS_W - 48, 8);

  ctx.fillStyle = "#34D399";
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillText(c.municipalBanner, 60, 74);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 38px ${FONT_STACK}`;
  ctx.fillText(`${c.headerBadge} · ${input.ticketId}`, 60, 126);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = `500 20px ${FONT_STACK}`;
  ctx.fillText(
    `${c.district}: ${input.districtName}  |  ${c.ward} #${wardNo}: ${input.wardName}`,
    60,
    166,
  );

  // Priority & SLA pill on top-right
  const prioBg =
    input.priority === "critical_sla" ? "#DC2626" : input.priority === "urgent" ? "#D97706" : "#059669";
  drawRoundedRect(ctx, CANVAS_W - 360, 56, 300, 96, 16);
  ctx.fillStyle = prioBg;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 22px ${FONT_STACK}`;
  ctx.fillText(`${c.priority}: ${prioText}`, CANVAS_W - 336, 98);
  ctx.font = `600 18px ${FONT_STACK}`;
  ctx.fillText(`${c.slaDeadline}: ${input.deadline}`, CANVAS_W - 336, 132);

  // ── 2. Metadata & Location Grid ────────────────────────────────────────────
  let y = 228;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 162, 16);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.stroke();

  const col1X = 76;
  const col2X = 640;
  ctx.fillStyle = "#64748B";
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(c.assignedOfficer.toUpperCase(), col1X, y + 34);
  ctx.fillText(c.issuedBy.toUpperCase(), col2X, y + 34);

  ctx.fillStyle = "#0F172A";
  ctx.font = `700 22px ${FONT_STACK}`;
  const cleanMob = input.subordinateMobile
    ? `+91 ${input.subordinateMobile.replace(/\D/g, "").slice(-10)}`
    : "";
  ctx.fillText(
    `${input.subordinateName}${input.subordinateEmpId ? ` (${input.subordinateEmpId})` : ""}`,
    col1X,
    y + 66,
  );
  ctx.fillText(
    `${input.authorityName}${input.authorityEmpId ? ` [${input.authorityEmpId}]` : ""}`,
    col2X,
    y + 66,
  );

  ctx.fillStyle = "#047857";
  ctx.font = `600 19px ${FONT_STACK}`;
  if (cleanMob) ctx.fillText(`WhatsApp / SMS: ${cleanMob}`, col1X, y + 96);

  ctx.fillStyle = "#334155";
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText(`${c.category}: ${catText}`, col2X, y + 96);

  ctx.fillStyle = "#0F172A";
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText(`${c.location}: ${input.landmark}`, col1X, y + 134);

  // Clickable Google Maps GPS link
  const gpsLabel = `GPS: ${input.lat.toFixed(5)}°N, ${input.lng.toFixed(5)}°E (Google Maps ↗)`;
  ctx.fillStyle = "#0284C7";
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText(gpsLabel, col2X, y + 134);
  links.push({ x: col2X, y: y + 112, w: 540, h: 32, url: mapsUrl });

  // ── 3. Citizen Before Photo & Problem Description ──────────────────────────
  y = 416;
  const photoBoxW = 390;
  const photoBoxH = 260;

  drawRoundedRect(ctx, 52, y, photoBoxW, photoBoxH, 16);
  ctx.fillStyle = "#F1F5F9";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();

  const img = includeBeforeImg && input.beforeImage ? await loadImageClean(input.beforeImage) : null;
  if (img) {
    ctx.save();
    drawRoundedRect(ctx, 54, y + 2, photoBoxW - 4, photoBoxH - 4, 14);
    ctx.clip();
    const scale = Math.max((photoBoxW - 4) / img.width, (photoBoxH - 4) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, 54 + (photoBoxW - 4 - dw) / 2, y + 2 + (photoBoxH - 4 - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = "#64748B";
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillText(c.beforePhoto, 90, y + 132);
  }
  // BEFORE pill
  drawRoundedRect(ctx, 68, y + 14, 128, 32, 16);
  ctx.fillStyle = "#DC2626";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 15px ${FONT_STACK}`;
  ctx.fillText("BEFORE", 96, y + 36);

  // Problem Details Card on right
  const descBoxX = 464;
  const descBoxW = CANVAS_W - descBoxX - 52;
  drawRoundedRect(ctx, descBoxX, y, descBoxW, photoBoxH, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = `800 20px ${FONT_STACK}`;
  ctx.fillText(c.problemSummary, descBoxX + 22, y + 36);

  ctx.fillStyle = "#1E293B";
  ctx.font = `700 21px ${FONT_STACK}`;
  const titleLines = wrapTextLines(ctx, problemTitle, descBoxW - 44, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, descBoxX + 22, y + 68 + i * 28));

  ctx.fillStyle = "#64748B";
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(c.problemDescription.toUpperCase(), descBoxX + 22, y + 136);

  ctx.fillStyle = "#334155";
  ctx.font = `500 18px ${FONT_STACK}`;
  const descText = input.description?.trim() || input.instructions?.trim() || problemTitle;
  const descLines = wrapTextLines(ctx, descText, descBoxW - 44, 4);
  descLines.forEach((line, i) => ctx.fillText(line, descBoxX + 22, y + 164 + i * 24));

  // ── 4. NagaraPulse AI Engineering Plan ─────────────────────────────────────
  y = 702;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 722, 18);
  ctx.fillStyle = "#EEF2FF";
  ctx.fill();
  ctx.strokeStyle = "#C7D2FE";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#1E1B4B";
  ctx.font = `800 24px ${FONT_STACK}`;
  ctx.fillText(`🤖 ${c.aiSummaryTitle}`, 78, y + 44);
  ctx.fillStyle = "#4338CA";
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText(
    `Daily Index (${ai.rateDateIndex}): ×${ai.dailyRateMultiplier} · Complexity ${ai.complexityScore}/100`,
    CANVAS_W - 470,
    y + 44,
  );

  // KPI Boxes (Workers / Materials / Daily Estimate)
  const kpiY = y + 66;
  const kpiW = (CANVAS_W - 104 - 52 - 32) / 3;
  const kpis = [
    {
      label: c.requiredWorkers,
      val: `${ai.workforce.totalWorkers} (${ai.workforce.estimatedDurationDays}d)`,
      sub: `Labor ₹${ai.laborCostInr.toLocaleString("en-IN")}`,
      bg: "#FFFFFF",
      fg: "#0F172A",
      subFg: "#475569",
    },
    {
      label: c.materialsList,
      val: `${ai.materials.length} BOM Items`,
      sub: `Materials ₹${ai.materialCostInr.toLocaleString("en-IN")}`,
      bg: "#FFFFFF",
      fg: "#0F172A",
      subFg: "#475569",
    },
    {
      label: c.dailyBudget,
      val: `₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")}`,
      sub: `Safety ₹${ai.safetyContingencyInr.toLocaleString("en-IN")}`,
      bg: "#4F46E5",
      fg: "#FFFFFF",
      subFg: "#E0E7FF",
    },
  ];
  kpis.forEach((k, idx) => {
    const kx = 78 + idx * (kpiW + 16);
    drawRoundedRect(ctx, kx, kpiY, kpiW, 108, 14);
    ctx.fillStyle = k.bg;
    ctx.fill();
    if (k.bg === "#FFFFFF") {
      ctx.strokeStyle = "#CBD5E1";
      ctx.stroke();
    }
    ctx.fillStyle = k.subFg;
    ctx.font = `700 15px ${FONT_STACK}`;
    ctx.fillText(k.label, kx + 18, kpiY + 30);
    ctx.fillStyle = k.fg;
    ctx.font = `800 28px ${FONT_STACK}`;
    ctx.fillText(k.val, kx + 18, kpiY + 66);
    ctx.fillStyle = k.subFg;
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillText(k.sub, kx + 18, kpiY + 94);
  });

  // Workers Breakdown & Materials List side by side
  const listY = kpiY + 128;
  const halfW = (CANVAS_W - 104 - 52 - 16) / 2;

  drawRoundedRect(ctx, 78, listY, halfW, 206, 14);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();
  ctx.fillStyle = "#312E81";
  ctx.font = `800 17px ${FONT_STACK}`;
  ctx.fillText(c.requiredWorkers.toUpperCase(), 98, listY + 30);
  ai.workforce.roles.slice(0, 4).forEach((r, idx) => {
    const ry = listY + 62 + idx * 36;
    ctx.fillStyle = "#0F172A";
    ctx.font = `700 17px ${FONT_STACK}`;
    const roleLabel = `${r.count}× ${translateWorkforceRole(r.role, lang)}`;
    const clipped = wrapTextLines(ctx, roleLabel, halfW - 130, 1)[0] ?? roleLabel;
    ctx.fillText(clipped, 98, ry);
    ctx.fillStyle = "#475569";
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillText(`₹${r.dailyWageInr}/d`, 78 + halfW - 98, ry);
  });

  const matX = 78 + halfW + 16;
  drawRoundedRect(ctx, matX, listY, halfW, 206, 14);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();
  ctx.fillStyle = "#312E81";
  ctx.font = `800 17px ${FONT_STACK}`;
  ctx.fillText(c.materialsList.toUpperCase(), matX + 20, listY + 30);
  ai.materials.slice(0, 4).forEach((m, idx) => {
    const my = listY + 62 + idx * 36;
    ctx.fillStyle = "#0F172A";
    ctx.font = `700 16px ${FONT_STACK}`;
    const matLabel = `${m.quantity} · ${translateMaterialName(m.name, lang)}`;
    const clipped = wrapTextLines(ctx, matLabel, halfW - 130, 1)[0] ?? matLabel;
    ctx.fillText(clipped, matX + 20, my);
    ctx.fillStyle = "#475569";
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillText(`₹${m.lineTotalInr.toLocaleString("en-IN")}`, matX + halfW - 96, my);
  });

  // Root-Cause Permanent Fix Approach
  const fixY = listY + 224;
  drawRoundedRect(ctx, 78, fixY, CANVAS_W - 156, 160, 14);
  ctx.fillStyle = "#ECFDF5";
  ctx.fill();
  ctx.strokeStyle = "#6EE7B7";
  ctx.stroke();
  ctx.fillStyle = "#065F46";
  ctx.font = `800 17px ${FONT_STACK}`;
  ctx.fillText(c.permanentFixTitle.toUpperCase(), 98, fixY + 30);
  ctx.fillStyle = "#064E3B";
  ctx.font = `500 18px ${FONT_STACK}`;
  const fixLines = wrapTextLines(ctx, permFix, CANVAS_W - 196, 4);
  fixLines.forEach((l, i) => ctx.fillText(l, 98, fixY + 62 + i * 24));

  // Authority Instructions Strip
  const instY = fixY + 174;
  drawRoundedRect(ctx, 78, instY, CANVAS_W - 156, 98, 14);
  ctx.fillStyle = "#FFFBEB";
  ctx.fill();
  ctx.strokeStyle = "#FCD34D";
  ctx.stroke();
  ctx.fillStyle = "#92400E";
  ctx.font = `800 16px ${FONT_STACK}`;
  ctx.fillText(c.authorityInstructions.toUpperCase(), 98, instY + 28);
  ctx.fillStyle = "#78350F";
  ctx.font = `500 17px ${FONT_STACK}`;
  const instText = input.instructions?.trim() || permFix;
  const instLines = wrapTextLines(ctx, instText, CANVAS_W - 196, 2);
  instLines.forEach((l, i) => ctx.fillText(l, 98, instY + 56 + i * 23));

  // ── 5. One-Tap Field Status & Final Photo Update Link ──────────────────────
  y = 1446;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 198, 16);
  ctx.fillStyle = "#0F172A";
  ctx.fill();

  ctx.fillStyle = "#34D399";
  ctx.font = `800 19px ${FONT_STACK}`;
  ctx.fillText(`🔗 ${c.oneTapFieldLinkTitle}`, 78, y + 40);

  ctx.fillStyle = "#E2E8F0";
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText(c.openTaskCta, 78, y + 72);

  drawRoundedRect(ctx, 78, y + 90, CANVAS_W - 156, 78, 12);
  ctx.fillStyle = "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#10B981";
  ctx.stroke();

  ctx.fillStyle = "#6EE7B7";
  ctx.font = `700 17px 'JetBrains Mono', monospace`;
  const linkLines = wrapTextLines(ctx, fullMagicLink, CANVAS_W - 200, 2);
  linkLines.forEach((l, i) => ctx.fillText(l, 96, y + 124 + i * 26));
  links.push({ x: 78, y: y + 90, w: CANVAS_W - 156, h: 78, url: fullMagicLink });

  // Footer
  ctx.fillStyle = "#64748B";
  ctx.font = `600 15px ${FONT_STACK}`;
  const issuedAt = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  ctx.fillText(
    `Generated by NagarPulse AI Governance Engine · ${issuedAt} · Ticket ${input.ticketId}`,
    52,
    1692,
  );

  return { canvas, links };
}

/** Generates and downloads `WorkOrder_<TicketID>.pdf` directly in the browser. */
export async function downloadWorkOrderPdf(input: WorkOrderPdfInput): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  let rendered = await renderWorkOrderCanvas(input, true);
  let dataUrl: string;
  try {
    dataUrl = rendered.canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    // Fallback if remote image tainted canvas
    rendered = await renderWorkOrderCanvas(input, false);
    dataUrl = rendered.canvas.toDataURL("image/jpeg", 0.92);
  }

  const jpegBytes = base64DataUrlToBytes(dataUrl);
  const pdfBlob = buildPdfFromJpegCanvas(
    jpegBytes,
    rendered.canvas.width,
    rendered.canvas.height,
    rendered.links,
  );

  const fileName = `WorkOrder_${cleanTicketFileSlug(input.ticketId)}.pdf`;
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Helper to map an Issue (MapPin) to WorkOrderPdfInput */
export function buildWorkOrderPdfInputFromIssue(
  issue: MapPin,
  lang: WorkOrderLang = "en",
  magicLinkOverride?: string,
): WorkOrderPdfInput {
  return {
    ticketId: issue.ticketId,
    title: issue.title,
    description: issue.description,
    category: issue.category,
    priority: issue.priority ?? "normal",
    districtName: issue.districtName ?? "Mysuru",
    wardNumber: issue.wardNumber ?? extractWardNumber(issue.wardName ?? issue.ward),
    wardName: issue.wardName ?? issue.ward ?? "Ward 24 • Kuvempunagar",
    landmark: issue.landmark,
    lat: issue.lat,
    lng: issue.lng,
    deadline: issue.deadline ?? new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
    beforeImage: issue.beforeImage,
    subordinateName: issue.assignedTo ?? "Ward Field Officer",
    subordinateEmpId: issue.assignedToId,
    subordinateMobile: issue.assignedToMobile,
    authorityName: issue.assignedBy ?? "District Authority",
    authorityEmpId: issue.assignedById,
    instructions: issue.dispatchNotes,
    magicLink: magicLinkOverride ?? issue.dispatchLink ?? `/field-task/${encodeURIComponent(issue.ticketId.replace(/^#/, ""))}`,
    aiAnalysis: issue.aiAnalysis,
    lang,
  };
}
