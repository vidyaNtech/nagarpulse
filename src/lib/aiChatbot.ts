import { MapPin } from "./mockData";
import { analyzeCivicIssueWithAI, extractWardNumber } from "./aiAnalyzer";
import { getSlaInfo } from "./slaUtils";
import { formatRemainingLocalized, getCategoryLabel, getStatusLabel } from "./i18n";
import {
  WorkOrderLang,
  translateAuditSummary,
  translateMaterialName,
  translatePermanentFix,
  translateProblemSummary,
  translateWorkforceRole,
} from "./workOrderI18n";

export interface ChatbotReply {
  text: string;
  matchedIssue?: MapPin;
  highlights?: { label: string; value: string; tone?: "normal" | "warn" | "danger" | "good" }[];
  suggestedFollowUps?: string[];
}

export function findTicketFromQuery(query: string, issues: MapPin[]): MapPin | undefined {
  const q = query.trim();
  if (!q) return undefined;
  const qUpper = q.toUpperCase();

  const fullMatch = qUpper.match(/#?NGR-[A-Z0-9]{2,4}-\d{3,5}/);
  if (fullMatch) {
    const clean = fullMatch[0].replace(/^#/, "");
    const exact = issues.find((i) => i.ticketId.replace(/^#/, "").toUpperCase() === clean);
    if (exact) return exact;
  }

  const direct = issues.find((i) => qUpper.includes(i.ticketId.replace(/^#/, "").toUpperCase()));
  if (direct) return direct;

  const numMatches = qUpper.match(/\b(\d{3,5})\b/g);
  if (numMatches) {
    for (const num of numMatches) {
      const hit = issues.find((i) => {
        const tail = i.ticketId.split("-").pop() ?? "";
        return tail === num || i.ticketId.endsWith(num);
      });
      if (hit) return hit;
    }
  }

  return undefined;
}

function getTripleSignOffLines(issue: MapPin, lang: WorkOrderLang): string[] {
  const stage1Done =
    Boolean(issue.afterImage?.trim()) ||
    ["proof_uploaded", "pending_approval", "resolved"].includes(issue.status);
  const stage2Done = issue.status === "pending_approval" || issue.status === "resolved";
  const stage3Done = issue.status === "resolved";

  const s1By = issue.assignedTo ? `${issue.assignedTo} (${issue.assignedToId ?? "Ward JE"})` : "Ward Officer";
  const s2By = issue.authorityVerifiedBy
    ? `${issue.authorityVerifiedBy} (${issue.authorityVerifiedById ?? "Authority"})`
    : "District Authority";
  const s3By = issue.reportedBy || "Original Citizen";

  if (lang === "kn") {
    return [
      `• ಹಂತ 1 (ವಾರ್ಡ್ ಅಧಿಕಾರಿ ಫೋಟೋ): ${stage1Done ? `ಪೂರ್ಣ (${s1By})` : `ಬಾಕಿ (${s1By})`}`,
      `• ಹಂತ 2 (ಜಿಲ್ಲಾ ಅಧಿಕಾರಿ ಪರಿಶೀಲನೆ): ${stage2Done ? `ಅನುಮೋದಿತ (${s2By})` : "ಬಾಕಿ"}`,
      `• ಹಂತ 3 (ನಾಗರಿಕ ದೃಢೀಕರಣ): ${stage3Done ? `ಮುಚ್ಚಲಾಗಿದೆ (${s3By}, ${issue.citizenRating ?? 5}/5 ★)` : "ಬಾಕಿ"}`,
    ];
  }
  if (lang === "hi") {
    return [
      `• चरण 1 (वार्ड अधिकारी फोटो): ${stage1Done ? `पूर्ण (${s1By})` : `लंबित (${s1By})`}`,
      `• चरण 2 (ज़िला अधिकारी सत्यापन): ${stage2Done ? `सत्यापित (${s2By})` : "लंबित"}`,
      `• चरण 3 (नागरिक पुष्टि): ${stage3Done ? `बंद (${s3By}, ${issue.citizenRating ?? 5}/5 ★)` : "लंबित"}`,
    ];
  }

  return [
    `• Stage 1 (Ward Subordinate After-Photo): ${stage1Done ? `Signed Off by ${s1By}` : `Pending (${s1By})`}`,
    `• Stage 2 (District Authority Check): ${stage2Done ? `Signed Off by ${s2By}` : "Pending"}`,
    `• Stage 3 (Citizen Final Close): ${stage3Done ? `Closed by ${s3By} (${issue.citizenRating ?? 5}/5 ★)` : "Pending"}`,
  ];
}

function getSuggestedFollowUps(lang: WorkOrderLang): string[] {
  if (lang === "kn") {
    return [
      "ಏಕೆ ತಡವಾಗಿದೆ?",
      "ಎಷ್ಟು ಕಾರ್ಮಿಕರು ಬೇಕು?",
      "ಯಾವ ಸಾಮಗ್ರಿಗಳು ಬೇಕು?",
      "ಈ ಟಿಕೆಟ್ ಅನ್ನು ಹೇಗೆ ಮುಚ್ಚುವುದು?",
    ];
  }
  if (lang === "hi") {
    return [
      "देरी क्यों हो रही है?",
      "कितने कर्मी आवश्यक हैं?",
      "कौन-सी सामग्री लानी होगी?",
      "यह टिकट कैसे बंद होगा?",
    ];
  }
  return [
    "Why is it delayed?",
    "How many workers are needed?",
    "What materials should the ward team bring?",
    "How do I close this ticket?",
  ];
}

function getAiForIssue(issue: MapPin) {
  return (
    issue.aiAnalysis ??
    analyzeCivicIssueWithAI({
      image: issue.beforeImage,
      title: issue.title,
      description: issue.description,
      category: issue.category,
      severity: issue.severity,
      rootCause: issue.rootCause,
      districtName: issue.districtName ?? "Mysuru",
      wardName: issue.wardName ?? issue.ward ?? "Ward 24 • Kuvempunagar",
      landmark: issue.landmark,
      lat: issue.lat,
      lng: issue.lng,
      confirmations: issue.confirmations,
      claimedExpenseInr: issue.claimedExpenseInr,
    })
  );
}

export function buildFullTicketReport(
  issue: MapPin,
  simOffset = 0,
  lang: WorkOrderLang = "en",
): ChatbotReply {
  const ai = getAiForIssue(issue);
  const sla = getSlaInfo(issue, simOffset);
  const wardNo = issue.wardNumber ?? extractWardNumber(issue.wardName ?? issue.ward);
  const statusLabel = getStatusLabel(issue.status, lang);
  const catLabel = getCategoryLabel(issue.category, lang);
  const rem = sla ? formatRemainingLocalized(sla.remainingMs, lang) : "";
  const slaText = sla
    ? sla.status === "breached"
      ? lang === "kn"
        ? `ವಿಳಂಬ (${rem})`
        : lang === "hi"
        ? `विलंबित (${rem})`
        : `OVERDUE (${rem})`
      : sla.status === "at_risk"
      ? lang === "kn"
        ? `ಅಪಾಯ (${rem})`
        : lang === "hi"
        ? `जोखिम (${rem})`
        : `At Risk (${rem})`
      : lang === "kn"
      ? `ಸಮಯಕ್ಕೆ (${rem})`
      : lang === "hi"
      ? `समय पर (${rem})`
      : `On Track (${rem})`
    : lang === "kn"
    ? "SLA ಮಿತಿ ಇಲ್ಲ"
    : lang === "hi"
    ? "कोई SLA सीमा नहीं"
    : "No SLA limit";

  const signOff = getTripleSignOffLines(issue, lang);
  const audit = ai.fundMisuseAudit;
  const auditSummary = translateAuditSummary(audit, lang);
  const permFix = translatePermanentFix(
    issue.category,
    issue.landmark,
    issue.wardName ?? issue.ward ?? "Ward 24",
    issue.districtName ?? "Mysuru",
    ai.permanentFixPlan,
    lang,
  );
  const rolesLine = ai.workforce.roles
    .map((r) => `${r.count}× ${translateWorkforceRole(r.role, lang)}`)
    .join(", ");
  const matsLine = ai.materials
    .map((m) => `${translateMaterialName(m.name, lang)} (${m.quantity})`)
    .join(", ");
  const localizedSummary = translateProblemSummary(issue, lang);

  let text = "";
  if (lang === "kn") {
    text = [
      `ಟಿಕೆಟ್ ${issue.ticketId} — ${localizedSummary} [${statusLabel}]`,
      `📍 ${issue.districtName ?? "Mysuru"} ಜಿಲ್ಲೆ · ವಾರ್ಡ್ #${wardNo} (${issue.wardName ?? issue.ward}) · ${issue.landmark}`,
      `🏷 ವಿಭಾಗ: ${catLabel} | ⏱ SLA: ${slaText}${issue.deadline ? ` (${issue.deadline})` : ""}`,
      `📸 ಫೋಟೋ: ${issue.beforeImage ? "ಮೊದಲು ✓" : "ಇಲ್ಲ"} | ${issue.afterImage ? "ನಂತರ ✓" : "ಬಾಕಿ"} · 🔥 ${issue.confirmations}`,
      `📝 ವಿವರ: ${issue.description || "ವಿವರಣೆ ಇಲ್ಲ"}`,
      ``,
      `ತ್ರಿ-ಹಂತದ ಅನುಮೋದನೆ ಸ್ಥಿತಿ:`,
      ...signOff,
      ``,
      `🤖 ನಗರಪಲ್ಸ್ AI ಎಂಜಿನಿಯರಿಂಗ್ ಯೋಜನೆ (ದೈನಂದಿನ ಸೂಚ್ಯಂಕ ×${ai.dailyRateMultiplier}):`,
      `• ಸಿಬ್ಬಂದಿ: ${ai.workforce.totalWorkers} ಕಾರ್ಮಿಕರು (${ai.workforce.estimatedDurationDays} ದಿನ) — ${rolesLine}`,
      `• ಸಾಮಗ್ರಿಗಳು: ${matsLine}`,
      `• ಶಾಶ್ವತ ಪರಿಹಾರ: ${permFix}`,
      `• ಹಣಕಾಸು & ಲೆಕ್ಕಪರಿಶೋಧನೆ: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} — ${auditSummary}`,
    ].join("\n");
  } else if (lang === "hi") {
    text = [
      `टिकट ${issue.ticketId} — ${localizedSummary} [${statusLabel}]`,
      `📍 ${issue.districtName ?? "Mysuru"} ज़िला · वार्ड #${wardNo} (${issue.wardName ?? issue.ward}) · ${issue.landmark}`,
      `🏷 श्रेणी: ${catLabel} | ⏱ SLA: ${slaText}${issue.deadline ? ` (${issue.deadline})` : ""}`,
      `📸 फोटो: ${issue.beforeImage ? "पहले ✓" : "नहीं"} | ${issue.afterImage ? "बाद में ✓" : "लंबित"} · 🔥 ${issue.confirmations}`,
      `📝 विवरण: ${issue.description || "कोई विवरण नहीं"}`,
      ``,
      `त्रि-स्तरीय अनुमोदन स्थिति:`,
      ...signOff,
      ``,
      `🤖 नगरपल्स AI इंजीनियरिंग योजना (दैनिक सूचकांक ×${ai.dailyRateMultiplier}):`,
      `• टीम: ${ai.workforce.totalWorkers} कर्मी (${ai.workforce.estimatedDurationDays} दिन) — ${rolesLine}`,
      `• सामग्री: ${matsLine}`,
      `• स्थायी समाधान: ${permFix}`,
      `• बजट व ऑडिट: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} — ${auditSummary}`,
    ].join("\n");
  } else {
    text = [
      `Ticket ${issue.ticketId} — ${issue.title} [${statusLabel}]`,
      `📍 ${issue.districtName ?? "Mysuru"} District · Ward #${wardNo} (${issue.wardName ?? issue.ward}) · ${issue.landmark}`,
      `🏷 Category: ${catLabel} | ⏱ SLA: ${slaText}${issue.deadline ? ` (Deadline: ${issue.deadline})` : ""}`,
      `📸 Photos: ${issue.beforeImage ? "Before Photo Uploaded ✓" : "No Before Photo"} | ${issue.afterImage ? "After Photo Uploaded ✓" : "After Photo Pending"} · 🔥 ${issue.confirmations} Hype/Supports`,
      `📝 Description: ${issue.description || "No description"}`,
      ``,
      `Triple-Sign-Off Status:`,
      ...signOff,
      ``,
      `🤖 NagaraPulse AI Engineering Plan (Daily Index ×${ai.dailyRateMultiplier}):`,
      `• Crew: ${ai.workforce.totalWorkers} workers (${ai.workforce.estimatedDurationDays}d) — ${rolesLine}`,
      `• Materials: ${matsLine}`,
      `• Permanent Fix: ${permFix}`,
      `• Funds & Audit: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} — ${auditSummary}`,
    ].join("\n");
  }

  return {
    text,
    matchedIssue: issue,
    highlights: [
      {
        label: lang === "kn" ? "ಸ್ಥಿತಿ" : lang === "hi" ? "स्थिति" : "Status",
        value: statusLabel,
        tone: issue.status === "resolved" ? "good" : "normal",
      },
      {
        label: "SLA",
        value: slaText,
        tone: sla?.status === "breached" ? "danger" : sla?.status === "at_risk" ? "warn" : "good",
      },
      {
        label: lang === "kn" ? "ಸಿಬ್ಬಂದಿ & ವೆಚ್ಚ" : lang === "hi" ? "टीम व लागत" : "Crew & Cost",
        value: `${ai.workforce.totalWorkers} · ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")}`,
        tone: "normal",
      },
      {
        label: lang === "kn" ? "ಆಡಿಟ್" : lang === "hi" ? "ऑडिट" : "Fund Audit",
        value:
          audit.status === "flagged"
            ? `${lang === "kn" ? "ಎಚ್ಚರಿಕೆ" : lang === "hi" ? "चिह्नित" : "Flagged"} (+${audit.variancePct}%)`
            : audit.status === "watch"
            ? lang === "kn" ? "ಪರಿಶೀಲನೆ" : lang === "hi" ? "निगरानी" : "Watch"
            : lang === "kn" ? "ಸ್ವಚ್ಛ" : lang === "hi" ? "स्वच्छ" : "Clean",
        tone: audit.status === "flagged" ? "danger" : audit.status === "watch" ? "warn" : "good",
      },
    ],
    suggestedFollowUps: getSuggestedFollowUps(lang),
  };
}

export function answerCivicQuestion(params: {
  query: string;
  issues: MapPin[];
  activeIssueId?: string | null;
  simOffset?: number;
  lang?: WorkOrderLang;
}): ChatbotReply {
  const { query, issues, activeIssueId, simOffset = 0, lang = "en" } = params;
  const q = query.trim();
  const ql = q.toLowerCase();

  const explicitMatch = findTicketFromQuery(q, issues);
  const activeIssue =
    explicitMatch ?? (activeIssueId ? issues.find((i) => i.id === activeIssueId) : undefined);

  const isFollowUpKeyword =
    /(delay|late|overdue|why|worker|crew|staff|people|material|bom|bring|cost|budget|fund|misuse|bill|expense|fix|prevent|permanent|close|resolve|verify|sign|rate|ತಡ|ಕಾರ್ಮಿಕ|ಸಾಮಗ್ರಿ|ವೆಚ್ಚ|ಪರಿಹಾರ|ಮುಚ್ಚು|ಏಕೆ|ಹೇಗೆ|देरी|कर्मी|सामग्री|खर्च|समाधान|बंद|क्यों|कैसे|लागत)/.test(
      ql,
    );

  if (explicitMatch && !isFollowUpKeyword) {
    return buildFullTicketReport(explicitMatch, simOffset, lang);
  }

  if (activeIssue) {
    const ai = getAiForIssue(activeIssue);
    const sla = getSlaInfo(activeIssue, simOffset);
    const signOff = getTripleSignOffLines(activeIssue, lang);
    const followUps = getSuggestedFollowUps(lang);

    if (/(delay|late|overdue|why|bottleneck|stuck|ತಡ|ವಿಳಂಬ|ಏಕೆ|देरी|क्यों)/.test(ql)) {
      const reasons: string[] = [];
      if (lang === "kn") {
        if (activeIssue.status === "submitted") reasons.push("ಜಿಲ್ಲಾ ಅಧಿಕಾರಿ ವಾರ್ಡ್ ಅಧಿಕಾರಿಗೆ ನಿಯೋಜಿಸಲು ಬಾಕಿ ಇದೆ.");
        else if (activeIssue.status === "assigned") reasons.push(`${activeIssue.assignedTo ?? "ವಾರ್ಡ್ ಅಧಿಕಾರಿ"} ಅವರಿಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ; ಹಂತ 1 ಪ್ರಾರಂಭ ಮತ್ತು ಫೋಟೋ ಬಾಕಿ.`);
        else if (activeIssue.status === "work_in_progress") reasons.push(`${activeIssue.assignedTo ?? "ವಾರ್ಡ್ ಅಧಿಕಾರಿ"} ಅಡಿಯಲ್ಲಿ ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ; ಅಂತಿಮ ಫೋಟೋ ಇನ್ನೂ ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ.`);
        else if (activeIssue.status === "proof_uploaded") reasons.push("ಹಂತ 1 ಫೋಟೋ ಸಲ್ಲಿಸಲಾಗಿದೆ, ಜಿಲ್ಲಾ ಅಧಿಕಾರಿಯ ಹಂತ 2 ಪರಿಶೀಲನೆ ಬಾಕಿ.");
        else if (activeIssue.status === "pending_approval") reasons.push("ಹಂತ 2 ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿದೆ — ನಾಗರಿಕರ ಅಂತಿಮ ರೇಟಿಂಗ್ ಬಾಕಿ.");
        else if (activeIssue.status === "reopened") reasons.push(`ಮರುಕೆಲಸಕ್ಕಾಗಿ ತೆರೆಯಲಾಗಿದೆ${activeIssue.rejectionNote ? `: "${activeIssue.rejectionNote}"` : "."}`);
        else reasons.push("ಈಗಾಗಲೇ ತ್ರಿ-ಹಂತದ ಅನುಮೋದನೆಯೊಂದಿಗೆ ಮುಚ್ಚಲಾಗಿದೆ.");
      } else if (lang === "hi") {
        if (activeIssue.status === "submitted") reasons.push("ज़िला अधिकारी द्वारा वार्ड अधिकारी को सौंपने की प्रतीक्षा है।");
        else if (activeIssue.status === "assigned") reasons.push(`${activeIssue.assignedTo ?? "वार्ड अधिकारी"} को सौंपा गया है; चरण 1 कार्य व फोटो लंबित है।`);
        else if (activeIssue.status === "work_in_progress") reasons.push(`${activeIssue.assignedTo ?? "वार्ड अधिकारी"} द्वारा कार्य प्रगति पर है; अंतिम फोटो अपलोड होना शेष है।`);
        else if (activeIssue.status === "proof_uploaded") reasons.push("चरण 1 फोटो अपलोड हो चुकी है, ज़िला अधिकारी द्वारा चरण 2 सत्यापन लंबित है।");
        else if (activeIssue.status === "pending_approval") reasons.push("चरण 2 सत्यापन पूर्ण — मूल नागरिक द्वारा रेटिंग व अंतिम पुष्टि लंबित है।");
        else if (activeIssue.status === "reopened") reasons.push(`पुनः कार्य के लिए खोला गया${activeIssue.rejectionNote ? `: "${activeIssue.rejectionNote}"` : "।"}`);
        else reasons.push("त्रि-स्तरीय अनुमोदन से टिकट पहले ही बंद हो चुका है।");
      } else {
        if (activeIssue.status === "submitted") {
          reasons.push("Still waiting for the District Authority to Verify & Assign it to the Ward Subordinate.");
        } else if (activeIssue.status === "assigned") {
          reasons.push(`Assigned to ${activeIssue.assignedTo ?? "Ward Officer"}, awaiting Stage 1 site start & after-photo submission.`);
        } else if (activeIssue.status === "work_in_progress") {
          reasons.push(`Field execution is active under ${activeIssue.assignedTo ?? "Ward Officer"}; Stage 1 final photo is not uploaded yet.`);
        } else if (activeIssue.status === "proof_uploaded") {
          reasons.push("Stage 1 photo is uploaded, waiting for District Authority Stage 2 final verification.");
        } else if (activeIssue.status === "pending_approval") {
          reasons.push("Stage 2 Authority verification is complete — waiting on the original Citizen reporter for Stage 3 rating & closure.");
        } else if (activeIssue.status === "reopened") {
          reasons.push(`Ticket was reopened for rework${activeIssue.rejectionNote ? `: "${activeIssue.rejectionNote}"` : "."}`);
        } else {
          reasons.push("Ticket is already Closed / Resolved via Triple Sign-Off.");
        }
      }
      if (sla) {
        reasons.push(`SLA: ${formatRemainingLocalized(sla.remainingMs, lang)}`);
      }
      return {
        text: `${activeIssue.ticketId}:\n${reasons.join(" ")}\n\n${signOff.join("\n")}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps.slice(1),
      };
    }

    if (/(worker|crew|staff|people|team|how many|ಕಾರ್ಮಿಕ|ಸಿಬ್ಬಂದಿ|ಎಷ್ಟು|कर्मी|कितने)/.test(ql)) {
      const rolesText = ai.workforce.roles
        .map((r) => `• ${r.count}× ${translateWorkforceRole(r.role, lang)} (₹${r.dailyWageInr})`)
        .join("\n");
      const text =
        lang === "kn"
          ? `${activeIssue.ticketId} — ${ai.workforce.totalWorkers} ಕಾರ್ಮಿಕರು (~${ai.workforce.estimatedDurationDays} ದಿನ):\n${rolesText}\nಒಟ್ಟು ಕೂಲಿ: ₹${ai.laborCostInr.toLocaleString("en-IN")}`
          : lang === "hi"
          ? `${activeIssue.ticketId} — ${ai.workforce.totalWorkers} कर्मी (~${ai.workforce.estimatedDurationDays} दिन):\n${rolesText}\nकुल श्रम लागत: ₹${ai.laborCostInr.toLocaleString("en-IN")}`
          : `${activeIssue.ticketId} requires ${ai.workforce.totalWorkers} workers for ~${ai.workforce.estimatedDurationDays} day(s) (Complexity ${ai.complexityScore}/100):\n${rolesText}\nTotal Labor Cost: ₹${ai.laborCostInr.toLocaleString("en-IN")}`;
      return {
        text,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps.slice(2),
      };
    }

    if (/(material|bom|bring|item|supply|tool|ಸಾಮಗ್ರಿ|ಯಾವ|सामग्री|कौन)/.test(ql)) {
      const mats = ai.materials
        .map((m) => `• ${m.quantity} × ${translateMaterialName(m.name, lang)} — ₹${m.lineTotalInr.toLocaleString("en-IN")}`)
        .join("\n");
      const text =
        lang === "kn"
          ? `${activeIssue.ticketId} ಸಾಮಗ್ರಿಗಳ ಪಟ್ಟಿ (ದೈನಂದಿನ ಸೂಚ್ಯಂಕ ${ai.rateDateIndex}):\n${mats}\nಒಟ್ಟು ಸಾಮಗ್ರಿ: ₹${ai.materialCostInr.toLocaleString("en-IN")}`
          : lang === "hi"
          ? `${activeIssue.ticketId} सामग्री सूची (दैनिक सूचकांक ${ai.rateDateIndex}):\n${mats}\nकुल सामग्री: ₹${ai.materialCostInr.toLocaleString("en-IN")}`
          : `${activeIssue.ticketId} Bill of Materials (Daily Index ${ai.rateDateIndex} ×${ai.dailyRateMultiplier}):\n${mats}\nTotal Materials: ₹${ai.materialCostInr.toLocaleString("en-IN")} (+₹${ai.safetyContingencyInr.toLocaleString("en-IN")} safety contingency)`;
      return {
        text,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps,
      };
    }

    if (/(cost|budget|fund|misuse|bill|expense|money|rupee|audit|₹|ವೆಚ್ಚ|ಬಜೆಟ್|खर्च|बजट|लागत)/.test(ql)) {
      const auditText = translateAuditSummary(ai.fundMisuseAudit, lang);
      const text =
        lang === "kn"
          ? `${activeIssue.ticketId} ವೆಚ್ಚ & AI ಹಣಕಾಸು ಆಡಿಟ್:\n• AI ಅಂದಾಜು: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")}\n• ಕ್ಲೈಮ್: ${activeIssue.claimedExpenseInr ? `₹${activeIssue.claimedExpenseInr.toLocaleString("en-IN")}` : "ಇನ್ನೂ ಇಲ್ಲ"}\n• ತೀರ್ಪು: ${auditText}`
          : lang === "hi"
          ? `${activeIssue.ticketId} लागत व AI धन ऑडिट:\n• AI अनुमान: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")}\n• दावा राशि: ${activeIssue.claimedExpenseInr ? `₹${activeIssue.claimedExpenseInr.toLocaleString("en-IN")}` : "अभी दर्ज नहीं"}\n• ऑडिट: ${auditText}`
          : `${activeIssue.ticketId} Cost & AI Fund Misuse Audit:\n• AI Estimated Total: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} (Materials ₹${ai.materialCostInr.toLocaleString("en-IN")} + Labor ₹${ai.laborCostInr.toLocaleString("en-IN")} + Safety ₹${ai.safetyContingencyInr.toLocaleString("en-IN")})\n• Claimed Expense: ${activeIssue.claimedExpenseInr ? `₹${activeIssue.claimedExpenseInr.toLocaleString("en-IN")}` : "Not yet submitted"}\n• Audit Verdict: ${auditText}`;
      return {
        text,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps,
      };
    }

    if (/(fix|prevent|permanent|solution|root|cause|engineering|ಪರಿಹಾರ|समाधान)/.test(ql)) {
      const perm = translatePermanentFix(
        activeIssue.category,
        activeIssue.landmark,
        activeIssue.wardName ?? activeIssue.ward ?? "Ward 24",
        activeIssue.districtName ?? "Mysuru",
        ai.permanentFixPlan,
        lang,
      );
      return {
        text: `${activeIssue.ticketId}:\n• ${perm}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps,
      };
    }

    if (/(close|resolve|verify|sign|rate|triple|finish|ಮುಚ್ಚು|ಹೇಗೆ|ಬಂದ್|बंद|कैसे)/.test(ql)) {
      const nextStep =
        lang === "kn"
          ? "ಹಂತ 1 (ವಾರ್ಡ್ ಅಧಿಕಾರಿ ಅಂತಿಮ ಫೋಟೋ) → ಹಂತ 2 (ಜಿಲ್ಲಾ ಅಧಿಕಾರಿ ಅನುಮೋದನೆ) → ಹಂತ 3 (ನಾಗರಿಕ ರೇಟಿಂಗ್ & ಮುಚ್ಚುವಿಕೆ)."
          : lang === "hi"
          ? "चरण 1 (वार्ड अधिकारी अंतिम फोटो) → चरण 2 (ज़िला अधिकारी सत्यापन) → चरण 3 (नागरिक रेटिंग व समापन)।"
          : activeIssue.status === "submitted"
          ? "District Authority opens Verify & Assign to dispatch the Ward Subordinate."
          : activeIssue.status === "assigned" || activeIssue.status === "work_in_progress" || activeIssue.status === "reopened"
          ? "Ward Subordinate opens the SMS/WhatsApp Field Task link, uploads the Final After Photo, and submits Stage 1."
          : activeIssue.status === "proof_uploaded"
          ? "District Authority clicks 'Stage 2: Verify Work' → 'Authority Verify & Finish'."
          : activeIssue.status === "pending_approval"
          ? "Original Citizen Reporter opens 'Verify & Close', rates 1–5 ★, and clicks 'Confirm Fix & Close Ticket'."
          : "All 3 stages have signed off — ticket is permanently Closed / Resolved.";

      return {
        text: `${activeIssue.ticketId}:\n${signOff.join("\n")}\n\n${nextStep}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: followUps,
      };
    }

    return buildFullTicketReport(activeIssue, simOffset, lang);
  }

  if (/(flag|misuse|fraud|overrun|audit|bill|ದುರುಪಯೋಗ|दुरुपयोग)/.test(ql)) {
    const flagged = issues.filter((i) => {
      const a = getAiForIssue(i);
      return a.fundMisuseAudit.status === "flagged" || a.fundMisuseAudit.status === "watch";
    });
    if (flagged.length === 0) {
      return {
        text:
          lang === "kn"
            ? "ಪ್ರಸ್ತುತ ಯಾವುದೇ ವೆಚ್ಚದ ಬಿಲ್‌ಗಳಲ್ಲಿ ದುರುಪಯೋಗ ಕಂಡುಬಂದಿಲ್ಲ."
            : lang === "hi"
            ? "वर्तमान में किसी भी खर्च बिल में कोई दुरुपयोग चिह्नित नहीं है।"
            : "No tickets currently have expense claims flagged for fund misuse. Ask about any Ticket ID (e.g. NGR-W24-8744 or NGR-SHV-4102) to audit its AI cost benchmark.",
        suggestedFollowUps: ["NGR-W24-8744", "NGR-SHV-4102"],
      };
    }
    const lines = flagged.slice(0, 4).map((i) => {
      const a = getAiForIssue(i);
      return `• ${i.ticketId} (${i.districtName}): ${translateAuditSummary(a.fundMisuseAudit, lang)}`;
    });
    return {
      text: `${lines.join("\n")}`,
      matchedIssue: flagged[0],
      suggestedFollowUps: getSuggestedFollowUps(lang),
    };
  }

  if (/(overdue|sla|breach|urgent|critical|ವಿಳಂಬ|गंभीर)/.test(ql)) {
    const overdue = issues.filter((i) => {
      const s = getSlaInfo(i, simOffset);
      return s && (s.status === "breached" || s.status === "at_risk");
    });
    const list = overdue.slice(0, 4).map((i) => `• ${i.ticketId} (${i.wardName}): ${i.title}`);
    return {
      text:
        overdue.length > 0
          ? `${list.join("\n")}`
          : lang === "kn"
          ? "ಎಲ್ಲಾ ಟಿಕೆಟ್‌ಗಳು SLA ಸಮಯದೊಳಗೆ ಇವೆ."
          : lang === "hi"
          ? "सभी ट्रैक किए गए टिकट SLA सीमा के भीतर हैं।"
          : "All tracked issues are currently within SLA windows. Enter any Ticket ID (e.g. NGR-SHV-4102) for a full report breakdown.",
      matchedIssue: overdue[0],
      suggestedFollowUps: getSuggestedFollowUps(lang),
    };
  }

  const sampleIds = issues.slice(0, 3).map((i) => i.ticketId.replace(/^#/, ""));
  if (lang === "kn") {
    return {
      text: `ನಾನು ನಗರಪಲ್ಸ್ AI ಸಹಾಯಕ. ಎಲ್ಲಾ ಜಿಲ್ಲೆಗಳ ${issues.length} ನಾಗರಿಕ ಟಿಕೆಟ್‌ಗಳ ಲೈವ್ ಮಾಹಿತಿ ನನ್ನಲ್ಲಿದೆ.\n\nಯಾವುದೇ ಟಿಕೆಟ್ ID (ಉದಾ: ${sampleIds.join(", ")}) ನಮೂದಿಸಿ ಅಥವಾ ಮಾತನಾಡಿ.`,
      suggestedFollowUps: [sampleIds[0] ?? "NGR-SHV-4102", "NGR-W24-8744"],
    };
  }
  if (lang === "hi") {
    return {
      text: `मैं नगरपल्स AI सहायक हूँ। मेरे पास सभी ज़िलों के ${issues.length} नागरिक टिकटों का लाइव डेटा है।\n\nकिसी भी टिकट ID (जैसे ${sampleIds.join(", ")}) को लिखें या माइक से पूछें।`,
      suggestedFollowUps: [sampleIds[0] ?? "NGR-SHV-4102", "NGR-W24-8744"],
    };
  }
  return {
    text: `I am the NagaraPulse AI Assistant with live access to ${issues.length} civic tickets across all districts.\n\nEnter or speak any Ticket ID (for example: ${sampleIds.join(", ")}) to inspect its Triple-Sign-Off status, SLA, AI workers & materials, dynamic daily ₹ estimate, and fund misuse audit.`,
    suggestedFollowUps: [
      `Tell me about ${sampleIds[0] ?? "NGR-SHV-4102"}`,
      "Show flagged fund misuse bills",
      "Show overdue SLA tickets",
    ],
  };
}
