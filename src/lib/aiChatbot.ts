import { MapPin } from "./mockData";
import { analyzeCivicIssueWithAI, extractWardNumber } from "./aiAnalyzer";
import { getSlaInfo, formatRemaining } from "./slaUtils";
import { STATUS_I18N, CATEGORY_I18N, WorkOrderLang } from "./workOrderI18n";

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

  // 1. Explicit full or partial NGR-* ticket code (e.g. NGR-SHV-4102, #NGR-W24-8841)
  const fullMatch = qUpper.match(/#?NGR-[A-Z0-9]{2,4}-\d{3,5}/);
  if (fullMatch) {
    const clean = fullMatch[0].replace(/^#/, "");
    const exact = issues.find((i) => i.ticketId.replace(/^#/, "").toUpperCase() === clean);
    if (exact) return exact;
  }

  // 2. Match any existing ticket slug contained directly in query
  const direct = issues.find((i) => qUpper.includes(i.ticketId.replace(/^#/, "").toUpperCase()));
  if (direct) return direct;

  // 3. Trailing numeric code e.g. "ticket 4102" or "4102"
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
  const stage1Done = Boolean(issue.afterImage?.trim()) ||
    ["proof_uploaded", "pending_approval", "resolved"].includes(issue.status);
  const stage2Done = issue.status === "pending_approval" || issue.status === "resolved";
  const stage3Done = issue.status === "resolved";

  const s1By = issue.assignedTo ? `${issue.assignedTo} (${issue.assignedToId ?? "Ward JE"})` : "Ward Officer (unassigned)";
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
  const statusLabel = STATUS_I18N[issue.status]?.[lang] ?? issue.status;
  const catLabel = CATEGORY_I18N[issue.category]?.[lang] ?? issue.category;
  const slaText = sla
    ? sla.status === "breached"
      ? `OVERDUE (${formatRemaining(sla.remainingMs)})`
      : sla.status === "at_risk"
      ? `At Risk (${formatRemaining(sla.remainingMs)})`
      : `On Track (${formatRemaining(sla.remainingMs)})`
    : "No SLA limit";

  const signOff = getTripleSignOffLines(issue, lang);
  const beforeStatus = issue.beforeImage ? "Before Photo Uploaded ✓" : "No Before Photo";
  const afterStatus = issue.afterImage ? "After Photo Uploaded ✓" : "After Photo Pending";
  const audit = ai.fundMisuseAudit;
  const fundsText = issue.claimedExpenseInr
    ? `AI Benchmark ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} vs Claimed ₹${issue.claimedExpenseInr.toLocaleString("en-IN")} (${audit.status.toUpperCase()})`
    : `AI Daily Estimate ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} (No bill claimed yet)`;

  const headerLine =
    lang === "kn"
      ? `ಟಿಕೆಟ್ ${issue.ticketId} — ${issue.title}`
      : lang === "hi"
      ? `टिकट ${issue.ticketId} — ${issue.title}`
      : `Ticket ${issue.ticketId} — ${issue.title}`;

  const text = [
    `${headerLine} [${statusLabel}]`,
    `📍 ${issue.districtName ?? "Mysuru"} District · Ward #${wardNo} (${issue.wardName ?? issue.ward}) · ${issue.landmark}`,
    `⏱ SLA: ${slaText}${issue.deadline ? ` (Deadline: ${issue.deadline})` : ""}`,
    `📸 Photos: ${beforeStatus} | ${afterStatus} · 🔥 ${issue.confirmations} Hype/Supports`,
    `📝 Description: ${issue.description || "No description"}`,
    ``,
    `Triple-Sign-Off Status:`,
    ...signOff,
    ``,
    `🤖 NagaraPulse AI Engineering Plan (Daily Index ×${ai.dailyRateMultiplier}):`,
    `• Crew: ${ai.workforce.totalWorkers} workers (${ai.workforce.estimatedDurationDays}d) — ${ai.workforce.roles.map((r) => `${r.count}× ${r.role}`).join(", ")}`,
    `• Materials: ${ai.materials.map((m) => `${m.name} (${m.quantity})`).join(", ")}`,
    `• Permanent Fix: ${ai.permanentFixPlan}`,
    `• Funds & Audit: ${fundsText}`,
  ].join("\n");

  return {
    text,
    matchedIssue: issue,
    highlights: [
      { label: "Status", value: statusLabel, tone: issue.status === "resolved" ? "good" : "normal" },
      {
        label: "SLA",
        value: slaText,
        tone: sla?.status === "breached" ? "danger" : sla?.status === "at_risk" ? "warn" : "good",
      },
      { label: "Crew & Cost", value: `${ai.workforce.totalWorkers} workers · ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")}`, tone: "normal" },
      {
        label: "Fund Audit",
        value: audit.status === "flagged" ? `Flagged (+${audit.variancePct}%)` : audit.status === "watch" ? "Watch" : "Clean",
        tone: audit.status === "flagged" ? "danger" : audit.status === "watch" ? "warn" : "good",
      },
    ],
    suggestedFollowUps: [
      "Why is it delayed?",
      "How many workers are needed?",
      "What materials should the ward team bring?",
      "How do I close this ticket?",
    ],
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

  // Check if user mentioned a specific ticket in this message
  const explicitMatch = findTicketFromQuery(q, issues);
  const activeIssue = explicitMatch ?? (activeIssueId ? issues.find((i) => i.id === activeIssueId) : undefined);

  // If query is primarily asking to inspect/lookup a newly specified ticket (or just typed an ID)
  const isFollowUpKeyword =
    /(delay|late|overdue|why|worker|crew|staff|people|material|bom|bring|cost|budget|fund|misuse|bill|expense|fix|prevent|permanent|close|resolve|verify|sign|rate|ತಡ|ಕಾರ್ಮಿಕ|ಸಾಮಗ್ರಿ|ವೆಚ್ಚ|ಪರಿಹಾರ|ಮುಚ್ಚು|देरी|कर्मी|सामग्री|खर्च|समाधान|बंद)/.test(
      ql,
    );

  if (explicitMatch && !isFollowUpKeyword) {
    return buildFullTicketReport(explicitMatch, simOffset, lang);
  }

  // Context-aware follow-up on an active ticket
  if (activeIssue) {
    const ai = getAiForIssue(activeIssue);
    const sla = getSlaInfo(activeIssue, simOffset);
    const signOff = getTripleSignOffLines(activeIssue, lang);

    if (/(delay|late|overdue|why|bottleneck|stuck|ತಡ|ವಿಳಂಬ|देरी|क्यों)/.test(ql)) {
      const reasons: string[] = [];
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
      if (sla?.status === "breached") {
        reasons.push(`SLA deadline (${activeIssue.deadline ?? "target"}) is currently OVERDUE by ${formatRemaining(sla.remainingMs).replace(" overdue", "")}.`);
      } else if (sla) {
        reasons.push(`SLA window: ${formatRemaining(sla.remainingMs)}.`);
      }
      return {
        text: `${activeIssue.ticketId} Status Diagnosis:\n${reasons.join(" ")}\n\n${signOff.join("\n")}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["How many workers are needed?", "What materials should the ward team bring?", "How do I close this ticket?"],
      };
    }

    if (/(worker|crew|staff|people|team|how many|ಕಾರ್ಮಿಕ|ಸಿಬ್ಬಂದಿ|कर्मी|कितने)/.test(ql)) {
      const rolesText = ai.workforce.roles
        .map((r) => `• ${r.count}× ${r.role} (₹${r.dailyWageInr}/day) — ${r.reason}`)
        .join("\n");
      return {
        text: `${activeIssue.ticketId} requires ${ai.workforce.totalWorkers} workers for ~${ai.workforce.estimatedDurationDays} day(s) (Complexity ${ai.complexityScore}/100):\n${rolesText}\nTotal Labor Cost: ₹${ai.laborCostInr.toLocaleString("en-IN")}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["What materials should the ward team bring?", "What is the AI daily budget?"],
      };
    }

    if (/(material|bom|bring|item|supply|tool|ಸಾಮಗ್ರಿ|सामग्री)/.test(ql)) {
      const mats = ai.materials
        .map((m) => `• ${m.quantity} × ${m.name} — ₹${m.lineTotalInr.toLocaleString("en-IN")}`)
        .join("\n");
      return {
        text: `${activeIssue.ticketId} Bill of Materials (Daily Index ${ai.rateDateIndex} ×${ai.dailyRateMultiplier}):\n${mats}\nTotal Materials: ₹${ai.materialCostInr.toLocaleString("en-IN")} (+₹${ai.safetyContingencyInr.toLocaleString("en-IN")} safety contingency)`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["What is the permanent fix plan?", "Any fund misuse flagged?"],
      };
    }

    if (/(cost|budget|fund|misuse|bill|expense|money|rupee|audit|₹|ವೆಚ್ಚ|ಬಜೆಟ್|खर्च|बजट)/.test(ql)) {
      return {
        text: `${activeIssue.ticketId} Cost & AI Fund Misuse Audit:\n• AI Estimated Total: ₹${ai.estimatedTotalCostInr.toLocaleString("en-IN")} (Materials ₹${ai.materialCostInr.toLocaleString("en-IN")} + Labor ₹${ai.laborCostInr.toLocaleString("en-IN")} + Safety ₹${ai.safetyContingencyInr.toLocaleString("en-IN")})\n• Claimed Expense: ${activeIssue.claimedExpenseInr ? `₹${activeIssue.claimedExpenseInr.toLocaleString("en-IN")}` : "Not yet submitted"}\n• Audit Verdict: ${ai.fundMisuseAudit.summary}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["How many workers are needed?", "How do I close this ticket?"],
      };
    }

    if (/(fix|prevent|permanent|solution|root|cause|engineering|ಪರಿಹಾರ|समाधान)/.test(ql)) {
      return {
        text: `${activeIssue.ticketId} Root Cause & Permanent Engineering Plan:\n• Reported Root Cause: ${activeIssue.rootCause}\n• Permanent Fix Plan: ${ai.permanentFixPlan}\n• Visual AI Note: ${ai.imageSignalSummary}`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["What materials should the ward team bring?", "How do I close this ticket?"],
      };
    }

    if (/(close|resolve|verify|sign|rate|triple|finish|ಮುಚ್ಚು|ಬಂದ್|बंद)/.test(ql)) {
      return {
        text: `${activeIssue.ticketId} follows Strict Triple-Sign-Off (cannot close prematurely):\n${signOff.join("\n")}\n\nNext Action: ${
          activeIssue.status === "submitted"
            ? "District Authority opens Verify & Assign to dispatch the Ward Subordinate."
            : activeIssue.status === "assigned" || activeIssue.status === "work_in_progress" || activeIssue.status === "reopened"
            ? "Ward Subordinate opens the SMS/WhatsApp Field Task link, uploads the Final After Photo, and submits Stage 1."
            : activeIssue.status === "proof_uploaded"
            ? "District Authority clicks 'Stage 2: Verify Work' → 'Authority Verify & Finish'."
            : activeIssue.status === "pending_approval"
            ? "Original Citizen Reporter opens 'Verify & Close', rates 1–5 ★, and clicks 'Confirm Fix & Close Ticket'."
            : "All 3 stages have signed off — ticket is permanently Closed / Resolved."
        }`,
        matchedIssue: activeIssue,
        suggestedFollowUps: ["Why is it delayed?", "Any fund misuse flagged?"],
      };
    }

    return buildFullTicketReport(activeIssue, simOffset, lang);
  }

  // Global / Fleet queries when no specific ticket is active yet
  if (/(flag|misuse|fraud|overrun|audit|bill)/.test(ql)) {
    const flagged = issues.filter((i) => {
      const a = getAiForIssue(i);
      return a.fundMisuseAudit.status === "flagged" || a.fundMisuseAudit.status === "watch";
    });
    if (flagged.length === 0) {
      return {
        text: "No tickets currently have expense claims flagged for fund misuse. Ask about any Ticket ID (e.g. NGR-W24-8744 or NGR-SHV-4102) to audit its AI cost benchmark.",
        suggestedFollowUps: ["Tell me about NGR-W24-8744", "Show overdue tickets"],
      };
    }
    const lines = flagged.slice(0, 4).map((i) => {
      const a = getAiForIssue(i);
      return `• ${i.ticketId} (${i.districtName}): ${a.fundMisuseAudit.summary}`;
    });
    return {
      text: `AI Fund Misuse & Cost Variance Alerts (${flagged.length} found):\n${lines.join("\n")}`,
      matchedIssue: flagged[0],
      suggestedFollowUps: ["Why is it delayed?", "How do I close this ticket?"],
    };
  }

  if (/(overdue|sla|breach|urgent|critical)/.test(ql)) {
    const overdue = issues.filter((i) => {
      const s = getSlaInfo(i, simOffset);
      return s && (s.status === "breached" || s.status === "at_risk");
    });
    const list = overdue.slice(0, 4).map((i) => `• ${i.ticketId} (${i.wardName}): ${i.title}`);
    return {
      text:
        overdue.length > 0
          ? `SLA Priority Watch (${overdue.length} issues at risk or overdue):\n${list.join("\n")}\nAsk about any ticket ID above for full AI diagnostics.`
          : "All tracked issues are currently within SLA windows. Enter any Ticket ID (e.g. NGR-SHV-4102) for a full report breakdown.",
      matchedIssue: overdue[0],
      suggestedFollowUps: overdue[0] ? ["Why is it delayed?", "How many workers are needed?"] : ["Tell me about NGR-SHV-4102"],
    };
  }

  const sampleIds = issues.slice(0, 3).map((i) => i.ticketId.replace(/^#/, ""));
  return {
    text: `I am the NagaraPulse AI Assistant with live access to ${issues.length} civic tickets across all districts.\n\nEnter or speak any Ticket ID (for example: ${sampleIds.join(", ")}) to inspect its Triple-Sign-Off status, SLA, AI workers & materials, dynamic daily ₹ estimate, and fund misuse audit.`,
    suggestedFollowUps: [
      `Tell me about ${sampleIds[0] ?? "NGR-SHV-4102"}`,
      "Show flagged fund misuse bills",
      "Show overdue SLA tickets",
    ],
  };
}
