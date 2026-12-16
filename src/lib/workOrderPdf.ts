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

interface PdfPageInput {
  jpegBytes: Uint8Array;
  imgW: number;
  imgH: number;
  links: PdfLinkRect[];
}

function buildPdfFromJpegPages(pages: PdfPageInput[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteLen = 0;
  const offsets: number[] = [0];

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLen += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const startObj = (id: number) => {
    offsets[id] = byteLen;
    pushStr(`${id} 0 obj\n`);
  };

  // Assign deterministic object IDs: 1 = Catalog, 2 = Pages, then per page (page, im, content, links...)
  let nextId = 3;
  const pageIds: {
    pageObj: number;
    imgObj: number;
    contentObj: number;
    linkObjs: number[];
    data: PdfPageInput;
  }[] = pages.map((pg) => {
    const pageObj = nextId++;
    const imgObj = nextId++;
    const contentObj = nextId++;
    const linkObjs = pg.links.map(() => nextId++);
    return { pageObj, imgObj, contentObj, linkObjs, data: pg };
  });

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  pushStr(`<< /Type /Pages /Kids [${pageIds.map((p) => `${p.pageObj} 0 R`).join(" ")}] /Count ${pageIds.length} >>\nendobj\n`);

  const scaleX = PDF_W_PT / CANVAS_W;
  const scaleY = PDF_H_PT / CANVAS_H;

  for (const p of pageIds) {
    const annotsRefList =
      p.linkObjs.length > 0 ? `/Annots [${p.linkObjs.map((id) => `${id} 0 R`).join(" ")}]` : "";

    startObj(p.pageObj);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W_PT.toFixed(2)} ${PDF_H_PT.toFixed(2)}] /Resources << /XObject << /Im0 ${p.imgObj} 0 R >> >> /Contents ${p.contentObj} 0 R ${annotsRefList} >>\nendobj\n`,
    );

    startObj(p.imgObj);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${p.data.imgW} /Height ${p.data.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(p.data.jpegBytes);
    pushStr("\nendstream\nendobj\n");

    const contentStream = `q\n${PDF_W_PT.toFixed(2)} 0 0 ${PDF_H_PT.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    startObj(p.contentObj);
    pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    p.data.links.forEach((lnk, idx) => {
      const objId = p.linkObjs[idx];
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
  }

  const xrefStart = byteLen;
  pushStr(`xref\n0 ${nextId}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < nextId; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  const merged = new Uint8Array(byteLen);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

function buildPdfFromJpegCanvas(
  jpegBytes: Uint8Array,
  imgW: number,
  imgH: number,
  links: PdfLinkRect[],
): Blob {
  return buildPdfFromJpegPages([{ jpegBytes, imgW, imgH, links }]);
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

async function renderAuthorityAuditPages(
  issue: MapPin,
  lang: WorkOrderLang,
  includePhotos: boolean,
): Promise<{ canvas: HTMLCanvasElement; links: PdfLinkRect[] }[]> {
  const c = getWorkOrderCopy(lang);
  const wardNo = issue.wardNumber ?? extractWardNumber(issue.wardName ?? issue.ward);
  const wardName = issue.assignedWard ?? issue.wardName ?? issue.ward ?? "Ward 24 • Kuvempunagar";
  const district = issue.districtName ?? "Mysuru";
  const mapsUrl = `https://www.google.com/maps?q=${issue.lat},${issue.lng}`;
  const ai =
    issue.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: issue.beforeImage,
      title: issue.title,
      description: issue.description,
      category: issue.category,
      severity: issue.severity,
      rootCause: issue.rootCause,
      districtName: district,
      wardName,
      landmark: issue.landmark,
      lat: issue.lat,
      lng: issue.lng,
      confirmations: issue.confirmations,
      claimedExpenseInr: issue.claimedExpenseInr,
    });

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d")!;
  const links: PdfLinkRect[] = [];

  // Background
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Header Banner
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, CANVAS_W, 146);
  ctx.fillStyle = "#D97706";
  ctx.fillRect(0, 146, CANVAS_W, 8);

  ctx.fillStyle = "#FBBF24";
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillText("NAGARPULSE · AUTHORITY VERIFICATION & EXPENSE AUDIT REPORT", 52, 46);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 34px ${FONT_STACK}`;
  ctx.fillText(`${issue.ticketId}  |  ${district} · Ward #${wardNo}`, 52, 92);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText(
    `Officer: ${issue.assignedSubordinateName ?? issue.assignedTo ?? "Ward Officer"} (${issue.assignedSubordinateId ?? issue.assignedToId ?? "JE"})  ·  Deadline: ${issue.deadline ?? "N/A"}`,
    52,
    126,
  );

  // Section 1: Problem & Location + Maps link
  let y = 178;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 210, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = `800 22px ${FONT_STACK}`;
  const titleLines = wrapTextLines(ctx, `${issue.title}`, CANVAS_W - 156, 2);
  titleLines.forEach((l, i) => ctx.fillText(l, 76, y + 38 + i * 28));

  ctx.fillStyle = "#334155";
  ctx.font = `500 17px ${FONT_STACK}`;
  const descLines = wrapTextLines(ctx, issue.description || issue.landmark, CANVAS_W - 156, 2);
  descLines.forEach((l, i) => ctx.fillText(l, 76, y + 102 + i * 24));

  ctx.fillStyle = "#0369A1";
  ctx.font = `700 17px ${FONT_STACK}`;
  ctx.fillText(`📍 ${issue.landmark} · ${wardName} (${issue.lat.toFixed(4)}°N, ${issue.lng.toFixed(4)}°E)`, 76, y + 162);

  ctx.fillStyle = "#2563EB";
  ctx.font = `700 16px 'JetBrains Mono', monospace`;
  ctx.fillText(`🗺 ${c.mapsPin}: ${mapsUrl}`, 76, y + 190);
  links.push({ x: 76, y: y + 168, w: CANVAS_W - 160, h: 32, url: mapsUrl });

  // Section 2: Side-by-Side Before & After Photos
  y = 412;
  const halfW = (CANVAS_W - 124) / 2;
  const beforeImg = includePhotos && issue.beforeImage ? await loadImageClean(issue.beforeImage) : null;
  const afterImg = includePhotos && issue.afterImage ? await loadImageClean(issue.afterImage) : null;

  const drawPhotoBox = (
    boxX: number,
    badge: string,
    badgeBg: string,
    imgEl: HTMLImageElement | null,
    fallbackTxt: string,
  ) => {
    drawRoundedRect(ctx, boxX, y, halfW, 330, 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.stroke();

    drawRoundedRect(ctx, boxX + 16, y + 14, 150, 30, 10);
    ctx.fillStyle = badgeBg;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 15px ${FONT_STACK}`;
    ctx.fillText(badge, boxX + 28, y + 35);

    const imgX = boxX + 16;
    const imgY = y + 54;
    const imgW = halfW - 32;
    const imgH = 260;
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.fillStyle = "#E2E8F0";
    ctx.fill();
    if (imgEl) {
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 12);
      ctx.clip();
      const ratio = Math.max(imgW / imgEl.width, imgH / imgEl.height);
      const dw = imgEl.width * ratio;
      const dh = imgEl.height * ratio;
      ctx.drawImage(imgEl, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#64748B";
      ctx.font = `600 17px ${FONT_STACK}`;
      ctx.fillText(fallbackTxt, imgX + 24, imgY + 135);
    }
  };

  drawPhotoBox(52, "BEFORE PHOTO", "#DC2626", beforeImg, "Before photo preview unavailable");
  drawPhotoBox(52 + halfW + 20, "AFTER PHOTO", "#059669", afterImg, "After photo preview unavailable");

  // Section 3: Cost Spent vs AI Benchmark & Audit Analysis
  y = 766;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 410, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();

  ctx.fillStyle = "#312E81";
  ctx.font = `800 20px ${FONT_STACK}`;
  ctx.fillText("EXPENSE AUDIT & AI COST BENCHMARK", 78, y + 38);

  const audit = ai.fundMisuseAudit;
  const claimedAmt = issue.claimedExpenseInr ?? audit.claimedExpenseInr;
  const cardW = (CANVAS_W - 196) / 3;
  const cards = [
    {
      label: "AI Estimated Cost",
      val: `₹${audit.baselineEstimateInr.toLocaleString("en-IN")}`,
      bg: "#EEF2FF",
      fg: "#312E81",
    },
    {
      label: "Cost Spent (Ward Officer)",
      val: claimedAmt ? `₹${claimedAmt.toLocaleString("en-IN")}` : "Not Claimed",
      bg: "#F8FAFC",
      fg: "#0F172A",
    },
    {
      label: "Audit Status / Variance",
      val: audit.variancePct !== undefined ? `${audit.variancePct >= 0 ? "+" : ""}${audit.variancePct}% (${audit.status.toUpperCase()})` : audit.status.toUpperCase(),
      bg: audit.status === "flagged" ? "#FEE2E2" : audit.status === "watch" ? "#FEF3C7" : "#D1FAE5",
      fg: audit.status === "flagged" ? "#991B1B" : audit.status === "watch" ? "#92400E" : "#065F46",
    },
  ];
  cards.forEach((cd, idx) => {
    const cx = 78 + idx * (cardW + 20);
    drawRoundedRect(ctx, cx, y + 58, cardW, 96, 12);
    ctx.fillStyle = cd.bg;
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.font = `700 15px ${FONT_STACK}`;
    ctx.fillText(cd.label, cx + 16, y + 86);
    ctx.fillStyle = cd.fg;
    ctx.font = `800 24px ${FONT_STACK}`;
    ctx.fillText(cd.val, cx + 16, y + 128);
  });

  ctx.fillStyle = "#0F172A";
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(`Bill Reference: ${issue.expenseBillNote ?? "None provided"}`, 78, y + 188);

  ctx.fillStyle = "#334155";
  ctx.font = `500 17px ${FONT_STACK}`;
  const summaryLines = wrapTextLines(ctx, audit.summary, CANVAS_W - 156, 3);
  summaryLines.forEach((l, i) => ctx.fillText(l, 78, y + 220 + i * 24));

  const rules = audit.auditRules ?? [];
  rules.slice(0, 4).forEach((r, idx) => {
    const ry = y + 306 + idx * 24;
    ctx.fillStyle = r.status === "flagged" ? "#B91C1C" : r.status === "watch" ? "#B45309" : "#047857";
    ctx.font = `700 15px ${FONT_STACK}`;
    ctx.fillText(`• ${r.rule}: ${r.detail}`, 78, ry);
  });

  // Section 4: Field Officer Notes & Receipts Summary
  y = 1200;
  drawRoundedRect(ctx, 52, y, CANVAS_W - 104, 430, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = `800 19px ${FONT_STACK}`;
  ctx.fillText("FIELD COMPLETION NOTES & RECEIPTS", 78, y + 38);

  ctx.fillStyle = "#334155";
  ctx.font = `500 17px ${FONT_STACK}`;
  const noteLines = wrapTextLines(ctx, issue.fieldNotes || "Completion notes pending.", CANVAS_W - 156, 4);
  noteLines.forEach((l, i) => ctx.fillText(l, 78, y + 74 + i * 25));

  const receipts = issue.expenseReceipts ?? [];
  ctx.fillStyle = "#1E293B";
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(
    receipts.length > 0
      ? `Attached Expense Receipts (${receipts.length}): shown below / Page 2`
      : "Attached Expense Receipts: No receipt photos attached",
    78,
    y + 196,
  );

  if (includePhotos && receipts.length > 0) {
    const thumbW = 240;
    const thumbH = 180;
    for (let i = 0; i < Math.min(4, receipts.length); i++) {
      const rec = receipts[i];
      const rx = 78 + i * (thumbW + 18);
      const ry = y + 216;
      const recImg = await loadImageClean(rec.dataUrl);
      drawRoundedRect(ctx, rx, ry, thumbW, thumbH, 10);
      ctx.fillStyle = "#F1F5F9";
      ctx.fill();
      ctx.strokeStyle = "#CBD5E1";
      ctx.stroke();
      if (recImg) {
        ctx.save();
        drawRoundedRect(ctx, rx, ry, thumbW, thumbH - 28, 10);
        ctx.clip();
        const ratio = Math.max(thumbW / recImg.width, (thumbH - 28) / recImg.height);
        const dw = recImg.width * ratio;
        const dh = recImg.height * ratio;
        ctx.drawImage(recImg, rx + (thumbW - dw) / 2, ry + (thumbH - 28 - dh) / 2, dw, dh);
        ctx.restore();
      }
      ctx.fillStyle = "#334155";
      ctx.font = `600 13px ${FONT_STACK}`;
      const cap = wrapTextLines(ctx, rec.name || `Receipt ${i + 1}`, thumbW - 16, 1)[0] ?? `Receipt ${i + 1}`;
      ctx.fillText(cap, rx + 8, ry + thumbH - 8);
    }
  }

  ctx.fillStyle = "#64748B";
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.fillText(
    `Generated by NagarPulse Audit Engine · ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · Ticket ${issue.ticketId}`,
    52,
    1692,
  );

  const pages: { canvas: HTMLCanvasElement; links: PdfLinkRect[] }[] = [{ canvas, links }];

  if (includePhotos && receipts.length > 0) {
    const p2 = document.createElement("canvas");
    p2.width = CANVAS_W;
    p2.height = CANVAS_H;
    const c2 = p2.getContext("2d")!;
    c2.fillStyle = "#F8FAFC";
    c2.fillRect(0, 0, CANVAS_W, CANVAS_H);
    c2.fillStyle = "#0F172A";
    c2.fillRect(0, 0, CANVAS_W, 110);
    c2.fillStyle = "#FFFFFF";
    c2.font = `800 26px ${FONT_STACK}`;
    c2.fillText(`${issue.ticketId} · ATTACHED EXPENSE RECEIPTS & BILLS`, 52, 66);

    const gridW = (CANVAS_W - 124) / 2;
    const gridH = 680;
    for (let i = 0; i < Math.min(4, receipts.length); i++) {
      const rec = receipts[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const gx = 52 + col * (gridW + 20);
      const gy = 140 + row * (gridH + 24);
      const recImg = await loadImageClean(rec.dataUrl);
      drawRoundedRect(c2, gx, gy, gridW, gridH, 14);
      c2.fillStyle = "#FFFFFF";
      c2.fill();
      c2.strokeStyle = "#CBD5E1";
      c2.stroke();
      c2.fillStyle = "#0F172A";
      c2.font = `700 18px ${FONT_STACK}`;
      c2.fillText(`Receipt #${i + 1}: ${rec.name || "Expense Bill"}`, gx + 20, gy + 36);
      if (recImg) {
        c2.save();
        drawRoundedRect(c2, gx + 16, gy + 54, gridW - 32, gridH - 72, 10);
        c2.clip();
        const ratio = Math.min((gridW - 32) / recImg.width, (gridH - 72) / recImg.height);
        const dw = recImg.width * ratio;
        const dh = recImg.height * ratio;
        c2.drawImage(recImg, gx + 16 + (gridW - 32 - dw) / 2, gy + 54 + (gridH - 72 - dh) / 2, dw, dh);
        c2.restore();
      }
    }
    pages.push({ canvas: p2, links: [] });
  }

  return pages;
}

/** Generates and downloads `AuthorityAudit_<TicketID>.pdf` with Before/After photos, Cost Audit, Maps pin & Receipts. */
export async function downloadAuthorityAuditPdf(
  issue: MapPin,
  lang: WorkOrderLang = "en",
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  let pages = await renderAuthorityAuditPages(issue, lang, true);
  const encodedPages: PdfPageInput[] = [];
  try {
    for (const pg of pages) {
      const dataUrl = pg.canvas.toDataURL("image/jpeg", 0.9);
      encodedPages.push({
        jpegBytes: base64DataUrlToBytes(dataUrl),
        imgW: pg.canvas.width,
        imgH: pg.canvas.height,
        links: pg.links,
      });
    }
  } catch {
    encodedPages.length = 0;
    pages = await renderAuthorityAuditPages(issue, lang, false);
    for (const pg of pages) {
      const dataUrl = pg.canvas.toDataURL("image/jpeg", 0.9);
      encodedPages.push({
        jpegBytes: base64DataUrlToBytes(dataUrl),
        imgW: pg.canvas.width,
        imgH: pg.canvas.height,
        links: pg.links,
      });
    }
  }

  const pdfBlob = buildPdfFromJpegPages(encodedPages);
  const fileName = `AuthorityAudit_${cleanTicketFileSlug(issue.ticketId)}.pdf`;
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
