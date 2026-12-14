import { AiIssueAnalysis, IssueCategory, IssuePriority, IssueStatus, MapPin } from "./mockData";

export type WorkOrderLang = "en" | "kn" | "hi";

export const WORK_ORDER_LANGS: { key: WorkOrderLang; label: string; speechLang: string }[] = [
  { key: "en", label: "English", speechLang: "en-IN" },
  { key: "kn", label: "ಕನ್ನಡ",   speechLang: "kn-IN" },
  { key: "hi", label: "हिंदी",   speechLang: "hi-IN" },
];

export interface WorkOrderUiCopy {
  headerBadge: string;
  translateLabel: string;
  district: string;
  ward: string;
  ticket: string;
  category: string;
  priority: string;
  location: string;
  mapsPin: string;
  slaDeadline: string;
  problemSummary: string;
  aiSummaryTitle: string;
  requiredWorkers: string;
  materialsList: string;
  dailyBudget: string;
  permanentFixTitle: string;
  authorityInstructions: string;
  openTaskCta: string;
  beforePhoto: string;
  afterPhotoLabel: string;
  gpsCheckLabel: string;
  fieldNotesLabel: string;
  submitDoneBtn: string;
  stage1DoneTitle: string;
  stage1DoneBody: string;
}

const UI_COPY: Record<WorkOrderLang, WorkOrderUiCopy> = {
  en: {
    headerBadge: "Ward Work Order",
    translateLabel: "Translate Work Order",
    district: "District",
    ward: "Ward",
    ticket: "Ticket",
    category: "Category",
    priority: "Priority",
    location: "Location",
    mapsPin: "Google Maps Pin",
    slaDeadline: "SLA Deadline",
    problemSummary: "Problem Summary",
    aiSummaryTitle: "NagaraPulse AI Work Plan",
    requiredWorkers: "Required Workers",
    materialsList: "Materials List (BOM)",
    dailyBudget: "Daily Est. Budget",
    permanentFixTitle: "Permanent Engineering Fix & Prevention Plan",
    authorityInstructions: "Authority Instructions",
    openTaskCta: "Upload Final Photo & Close Stage 1",
    beforePhoto: "Reported Photo (Before)",
    afterPhotoLabel: "1. Final After Completion Photo",
    gpsCheckLabel: "2. GPS Geo-Fence Proximity",
    fieldNotesLabel: "3. Field Notes",
    submitDoneBtn: "Submit Final Photo & Mark Work Done",
    stage1DoneTitle: "Stage 1 Final Photo Submitted!",
    stage1DoneBody:
      "Status updated to Pending Authority Verification (ticket closes only after District Authority & Citizen also sign off).",
  },
  kn: {
    headerBadge: "ವಾರ್ಡ್ ಕಾರ್ಯ ಆದೇಶ",
    translateLabel: "ಕಾರ್ಯ ಆದೇಶ ಅನುವಾದ",
    district: "ಜಿಲ್ಲೆ",
    ward: "ವಾರ್ಡ್",
    ticket: "ಟಿಕೆಟ್",
    category: "ವಿಭಾಗ",
    priority: "ಆದ್ಯತೆ",
    location: "ಸ್ಥಳ",
    mapsPin: "ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ಪಿನ್",
    slaDeadline: "SLA ಗಡುವು",
    problemSummary: "ಸಮಸ್ಯೆಯ ಸಾರಾಂಶ",
    aiSummaryTitle: "ನಗರಪಲ್ಸ್ AI ಕಾರ್ಯ ಯೋಜನೆ",
    requiredWorkers: "ಅಗತ್ಯವಿರುವ ಕಾರ್ಮಿಕರು",
    materialsList: "ಸಾಮಗ್ರಿಗಳ ಪಟ್ಟಿ (BOM)",
    dailyBudget: "ದೈನಂದಿನ ಅಂದಾಜು ವೆಚ್ಚ",
    permanentFixTitle: "ಶಾಶ್ವತ ತಾಂತ್ರಿಕ ಪರಿಹಾರ ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆ ಯೋಜನೆ",
    authorityInstructions: "ಅಧಿಕಾರಿಗಳ ಸೂಚನೆಗಳು",
    openTaskCta: "ಅಂತಿಮ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಮತ್ತು ಹಂತ 1 ಪೂರ್ಣಗೊಳಿಸಿ",
    beforePhoto: "ವರದಿ ಮಾಡಿದ ಫೋಟೋ (ಮೊದಲು)",
    afterPhotoLabel: "1. ಕೆಲಸ ಪೂರ್ಣಗೊಂಡ ನಂತರದ ಫೋಟೋ",
    gpsCheckLabel: "2. GPS ಜಿಯೋ-ಫೆನ್ಸ್ ದೃಢೀಕರಣ",
    fieldNotesLabel: "3. ಕ್ಷೇತ್ರ ಟಿಪ್ಪಣಿಗಳು",
    submitDoneBtn: "ಅಂತಿಮ ಫೋಟೋ ಸಲ್ಲಿಸಿ ಮತ್ತು ಕೆಲಸ ಪೂರ್ಣವೆಂದು ಗುರುತಿಸಿ",
    stage1DoneTitle: "ಹಂತ 1 ಅಂತಿಮ ಫೋಟೋ ಸಲ್ಲಿಸಲಾಗಿದೆ!",
    stage1DoneBody:
      "ಸ್ಥಿತಿ 'ಅಧಿಕಾರಿ ಪರಿಶೀಲನೆ ಬಾಕಿ' ಗೆ ನವೀಕರಿಸಲಾಗಿದೆ (ಜಿಲ್ಲಾ ಅಧಿಕಾರಿ ಮತ್ತು ನಾಗರಿಕರ ಅನುಮೋದನೆಯ ನಂತರವೇ ಟಿಕೆಟ್ ಮುಚ್ಚಲಾಗುತ್ತದೆ).",
  },
  hi: {
    headerBadge: "वार्ड कार्य आदेश",
    translateLabel: "कार्य आदेश अनुवाद",
    district: "ज़िला",
    ward: "वार्ड",
    ticket: "टिकट",
    category: "श्रेणी",
    priority: "प्राथमिकता",
    location: "स्थान",
    mapsPin: "गूगल मैप्स पिन",
    slaDeadline: "SLA अंतिम तिथि",
    problemSummary: "समस्या का सारांश",
    aiSummaryTitle: "नगरपल्स AI कार्य योजना",
    requiredWorkers: "आवश्यक कर्मी",
    materialsList: "सामग्री सूची (BOM)",
    dailyBudget: "दैनिक अनुमानित बजट",
    permanentFixTitle: "स्थायी इंजीनियरिंग समाधान एवं रोकथाम योजना",
    authorityInstructions: "अधिकारी निर्देश",
    openTaskCta: "अंतिम फोटो अपलोड करें और चरण 1 पूरा करें",
    beforePhoto: "रिपोर्ट की गई फोटो (पहले)",
    afterPhotoLabel: "1. कार्य पूर्ण होने की अंतिम फोटो",
    gpsCheckLabel: "2. GPS जियो-फेंस सत्यापन",
    fieldNotesLabel: "3. फील्ड नोट्स",
    submitDoneBtn: "अंतिम फोटो जमा करें और कार्य पूर्ण चिह्नित करें",
    stage1DoneTitle: "चरण 1 की अंतिम फोटो जमा हो गई!",
    stage1DoneBody:
      "स्थिति 'अधिकारी सत्यापन लंबित' पर अपडेट हो गई है (ज़िला अधिकारी और नागरिक की पुष्टि के बाद ही टिकट बंद होगा)।",
  },
};

export const CATEGORY_I18N: Record<IssueCategory, Record<WorkOrderLang, string>> = {
  pothole: {
    en: "Road Pothole / Surface Damage",
    kn: "ರಸ್ತೆ ಗುಂಡಿ / ಮೇಲ್ಮೈ ಹಾನಿ",
    hi: "सड़क गड्ढा / सतह क्षति",
  },
  traffic: {
    en: "Traffic Chokepoint / Signal Issue",
    kn: "ಸಂಚಾರ ದಟ್ಟಣೆ / ಸಿಗ್ನಲ್ ಸಮಸ್ಯೆ",
    hi: "ट्रैफिक जाम / सिग्नल समस्या",
  },
  streetlight: {
    en: "Streetlight / Electrical Fault",
    kn: "ಬೀದಿ ದೀಪ / ವಿದ್ಯುತ್ ದೋಷ",
    hi: "स्ट्रीटलाइट / बिजली खराबी",
  },
  waste: {
    en: "Solid Waste / Garbage Overflow",
    kn: "ಘನತ್ಯಾಜ್ಯ / ಕಸದ ಸಮಸ್ಯೆ",
    hi: "कचरा जमाव / सफाई समस्या",
  },
  drainage: {
    en: "Stormwater Drain / Manhole Blockage",
    kn: "ಒಳಚರಂಡಿ / ಮ್ಯಾನ್‌ಹೋಲ್ ತಡೆ",
    hi: "नाली / मैनहोल अवरोध",
  },
  flyover: {
    en: "Flyover / Structural Damage",
    kn: "ಫ್ಲೈಓವರ್ / ರಚನಾತ್ಮಕ ಹಾನಿ",
    hi: "फ्लाईओवर / संरचनात्मक क्षति",
  },
};

export const PRIORITY_I18N: Record<IssuePriority, Record<WorkOrderLang, string>> = {
  normal: { en: "Normal", kn: "ಸಾಮಾನ್ಯ", hi: "सामान्य" },
  urgent: { en: "Urgent", kn: "ತುರ್ತು", hi: "अत्यावश्यक" },
  critical_sla: { en: "Critical SLA", kn: "ಗಂಭೀರ SLA", hi: "गंभीर SLA" },
};

export const STATUS_I18N: Record<IssueStatus, Record<WorkOrderLang, string>> = {
  submitted:        { en: "Submitted", kn: "ಸಲ್ಲಿಸಲಾಗಿದೆ", hi: "दर्ज किया गया" },
  assigned:         { en: "Assigned to Ward Officer", kn: "ವಾರ್ಡ್ ಅಧಿಕಾರಿಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ", hi: "वार्ड अधिकारी को सौंपा गया" },
  under_inspection: { en: "Under Inspection", kn: "ತಪಾಸಣೆಯಲ್ಲಿದೆ", hi: "निरीक्षण के अधीन" },
  work_in_progress: { en: "Work In Progress", kn: "ಕೆಲಸ ಪ್ರಗತಿಯಲ್ಲಿದೆ", hi: "कार्य प्रगति पर है" },
  proof_uploaded:   { en: "Pending Authority Verification", kn: "ಅಧಿಕಾರಿ ಪರಿಶೀಲನೆ ಬಾಕಿ", hi: "अधिकारी सत्यापन लंबित" },
  pending_approval: { en: "Pending Citizen Confirmation", kn: "ನಾಗರಿಕರ ದೃಢೀಕರಣ ಬಾಕಿ", hi: "नागरिक पुष्टि लंबित" },
  resolved:         { en: "Closed / Resolved", kn: "ಮುಚ್ಚಲಾಗಿದೆ / ಪರಿಹರಿಸಲಾಗಿದೆ", hi: "बंद / हल हो गया" },
  reopened:         { en: "Reopened for Rework", kn: "ಮರುಕೆಲಸಕ್ಕಾಗಿ ತೆರೆಯಲಾಗಿದೆ", hi: "पुनः कार्य हेतु खोला गया" },
};

export function getWorkOrderCopy(lang: WorkOrderLang): WorkOrderUiCopy {
  return UI_COPY[lang] ?? UI_COPY.en;
}

export function translateProblemSummary(issue: Pick<MapPin, "category" | "title" | "landmark" | "wardName">, lang: WorkOrderLang): string {
  if (lang === "en") return issue.title;
  const catLabel = CATEGORY_I18N[issue.category]?.[lang] ?? issue.category;
  const wardLabel = issue.wardName ?? "";
  if (lang === "kn") {
    return `${catLabel} — "${issue.title}" (${issue.landmark}${wardLabel ? `, ${wardLabel}` : ""}).`;
  }
  return `${catLabel} — "${issue.title}" (${issue.landmark}${wardLabel ? `, ${wardLabel}` : ""}).`;
}

export function translateWorkersSummary(ai: AiIssueAnalysis | undefined, fallbackWorkers: number | undefined, lang: WorkOrderLang): string {
  const count = ai?.workforce.totalWorkers ?? fallbackWorkers ?? 2;
  const days = ai?.workforce.estimatedDurationDays ?? 1;
  if (!ai || lang === "en") {
    const roleList = ai?.workforce.roles.map((r) => `${r.count}× ${r.role}`).join(", ");
    return roleList ? `${count} workers (${days}d): ${roleList}` : `${count} workers (${days}d)`;
  }
  if (lang === "kn") {
    const roleHint = ai.workforce.roles.map((r) => `${r.count}× ${r.role}`).join(", ");
    return `ಒಟ್ಟು ${count} ಸಿಬ್ಬಂದಿ (${days} ದಿನ) — ${roleHint}`;
  }
  const roleHint = ai.workforce.roles.map((r) => `${r.count}× ${r.role}`).join(", ");
  return `कुल ${count} कर्मी (${days} दिन) — ${roleHint}`;
}

export function translateMaterialsSummary(
  ai: AiIssueAnalysis | undefined,
  fallbackMaterialsText: string | undefined,
  lang: WorkOrderLang,
): string {
  const base = ai?.materials.map((m) => `${m.name} (${m.quantity})`).join(", ") ?? fallbackMaterialsText ?? "";
  if (!base) return "";
  if (lang === "kn") return `ಸಾಮಗ್ರಿಗಳು: ${base}`;
  if (lang === "hi") return `आवश्यक सामग्री: ${base}`;
  return base;
}

export function translatePermanentFix(
  category: IssueCategory,
  landmark: string,
  wardName: string,
  districtName: string,
  enPlan: string | undefined,
  lang: WorkOrderLang,
): string {
  if (lang === "en") return enPlan ?? "";
  const loc = `${landmark || wardName} (${wardName}, ${districtName})`;
  if (lang === "kn") {
    const map: Record<IssueCategory, string> = {
      pothole: `${loc} ನಲ್ಲಿ ಹಾನಿಗೊಳಗಾದ ಪದರವನ್ನು ಅಗೆದು WMM ಜಲ್ಲಿ ಹಾಕಿ, RS-1 ಟ್ಯಾಕ್ ಕೋಟ್ ಸೀಲ್ ಮಾಡಿ ಹಾಟ್-ಮಿಕ್ಸ್ ಬಿಟುಮೆನ್ ರೋಲಿಂಗ್ ಮೂಲಕ ಮಳೆನೀರು ಬದಿಯ ಚರಂಡಿಗೆ ಹರಿಯುವಂತೆ ಶಾಶ್ವತ ದುರಸ್ತಿ ಮಾಡಿ.`,
      drainage: `${loc} ನಲ್ಲಿ ಚರಂಡಿ ಹೂಳನ್ನು ಯಂತ್ರದಿಂದ ಸಂಪೂರ್ಣವಾಗಿ ತೆಗೆದುಹಾಕಿ, ಸಮತಟ್ಟಾದ ಪ್ರೀಕಾಸ್ಟ್ RCC ಸ್ಲ್ಯಾಬ್ ಅಳವಡಿಸಿ ನಿಯಮಿತ ಸ್ವಚ್ಛತೆ ನಿಗದಿಪಡಿಸಿ.`,
      streetlight: `${loc} ನಲ್ಲಿ ಭೂಗತ ಕೇಬಲ್ ಜಂಕ್ಷನ್ ವಾಟರ್‌ಪ್ರೂಫ್ ಮಾಡಿ, ಸರ್ಜ್-ಪ್ರೊಟೆಕ್ಟೆಡ್ IP66 LED ದೀಪ ಮತ್ತು ಅರ್ಥಿಂಗ್ ಅಳವಡಿಸಿ.`,
      waste: `${loc} ನಲ್ಲಿ ಕಸವನ್ನು ಸಂಪೂರ್ಣ ತೆರವುಗೊಳಿಸಿ ಬಯೋ-ಸ್ಯಾನಿಟೈಸ್ ಮಾಡಿ, ಮುಚ್ಚಿದ ಟ್ವಿನ್-ಬಿನ್‌ಗಳನ್ನು ಅಳವಡಿಸಿ GPS ಮಾರ್ಗ ಟ್ರ್ಯಾಕಿಂಗ್ ಲಿಂಕ್ ಮಾಡಿ.`,
      traffic: `${loc} ನಲ್ಲಿ ಸ್ಪ್ರಿಂಗ್-ಪೋಸ್ಟ್ ಚಾನಲೈಜರ್, ಥರ್ಮೋಪ್ಲಾಸ್ಟಿಕ್ ಲೇನ್ ಗುರುತು ಮತ್ತು ಪೀಕ್-ಅವರ್ ಟ್ರಾಫಿಕ್ ನಿಯಂತ್ರಣ ಅಳವಡಿಸಿ.`,
      flyover: `${loc} ನಲ್ಲಿ ಆಂಕರ್ ಬೋಲ್ಟ್ ಮತ್ತು ಡೆಕ್ ರಾಡ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ M30 ಗ್ರೌಟ್‌ನಿಂದ ರೇಲಿಂಗ್ ಬಲಪಡಿಸಿ ಮತ್ತು ಪ್ರತಿಫಲಕ ಸುರಕ್ಷತಾ ಚಿಹ್ನೆಗಳನ್ನು ಹಾಕಿ.`,
    };
    return map[category];
  }
  const hiMap: Record<IssueCategory, string> = {
    pothole: `${loc} पर क्षतिग्रस्त परत को काटकर WMM गिट्टी बिछाएँ, RS-1 टैक कोट से सील करें और हॉट-मिक्स बिटुमेन कॉम्पैक्शन के साथ किनारे की नाली की ओर ढलान दें ताकि जलभराव न हो।`,
    drainage: `${loc} में जेटिंग मशीन से पूरी गाद साफ़ करें, मजबूत प्रीकास्ट RCC स्लैब/जाली लगाएँ और नियमित सफाई शेड्यूल तय करें।`,
    streetlight: `${loc} में भूमिगत केबल जंक्शन को वॉटरप्रूफ करें, सर्ज-प्रोटेक्टेड IP66 LED लाइट और अर्थिंग रॉड स्थापित करें।`,
    waste: `${loc} से पूरा कचरा हटाकर ब्लीचिंग/बायो-सैनिटाइज़ करें, ढके हुए ट्विन-बिन लगाएँ और कलेक्शन वाहन GPS रूट लॉक करें।`,
    traffic: `${loc} पर स्प्रिंग-पोस्ट, थर्मोप्लास्टिक लेन मार्किंग लगाएँ और अतिक्रमण हटाकर पीक-आवर सिग्नल संतुलित करें।`,
    flyover: `${loc} पर एंकर बोल्ट और स्टील रीबार की जांच कर M30 नॉन-श्रिंक ग्राउट से रेलिंग मजबूत करें और रिफ्लेक्टिव बैरिकेड लगाएँ।`,
  };
  return hiMap[category];
}

export interface LocalizedDispatchFields {
  ticketId: string;
  title?: string;
  category: IssueCategory;
  districtName: string;
  wardNumber: string;
  wardName: string;
  landmark: string;
  lat: number;
  lng: number;
  deadline: string;
  priority: IssuePriority;
  instructions?: string;
  aiWorkers?: number;
  aiMaterialsText?: string;
  aiBudgetInr?: number;
  aiPermanentFix?: string;
  aiAnalysis?: AiIssueAnalysis;
}

export function buildLocalizedDispatchMessage(
  record: LocalizedDispatchFields,
  fullLink: string,
  lang: WorkOrderLang = "en",
): string {
  const c = getWorkOrderCopy(lang);
  const mapsUrl = `https://www.google.com/maps?q=${record.lat.toFixed(5)},${record.lng.toFixed(5)}`;
  const catText = CATEGORY_I18N[record.category]?.[lang] ?? record.category.toUpperCase();
  const prioText = PRIORITY_I18N[record.priority]?.[lang] ?? record.priority.toUpperCase();
  const summaryText = record.title
    ? translateProblemSummary(
        { category: record.category, title: record.title, landmark: record.landmark, wardName: record.wardName },
        lang,
      )
    : catText;
  const workersText = translateWorkersSummary(record.aiAnalysis, record.aiWorkers, lang);
  const materialsText =
    record.aiAnalysis?.materials.map((m) => `${m.name} (${m.quantity})`).join(", ") ??
    record.aiMaterialsText ??
    "";
  const budgetVal = record.aiAnalysis?.estimatedTotalCostInr ?? record.aiBudgetInr ?? 0;
  const permFixText = translatePermanentFix(
    record.category,
    record.landmark,
    record.wardName,
    record.districtName,
    record.aiAnalysis?.permanentFixPlan ?? record.aiPermanentFix,
    lang,
  );

  const lines = [
    `🚨 *NagarPulse — ${c.headerBadge}*`,
    `${c.district}: ${record.districtName} | ${c.ward} #${record.wardNumber} (${record.wardName})`,
    `${c.ticket}: ${record.ticketId} | ${c.category}: ${catText} | ${c.priority}: ${prioText}`,
    `${c.problemSummary}: ${summaryText}`,
    `${c.location}: ${record.landmark}`,
    `${c.mapsPin}: ${mapsUrl}`,
    `${c.slaDeadline}: ${record.deadline}`,
    `--- ${c.aiSummaryTitle} ---`,
    `${c.requiredWorkers}: ${workersText}`,
  ];
  if (materialsText) {
    lines.push(`${c.materialsList}: ${materialsText}`);
  }
  if (budgetVal > 0) {
    lines.push(`${c.dailyBudget}: ₹${budgetVal.toLocaleString("en-IN")}`);
  }
  if (permFixText) {
    lines.push(`${c.permanentFixTitle}: ${permFixText}`);
  }
  if (record.instructions && lang === "en") {
    lines.push(`${c.authorityInstructions}: ${record.instructions}`);
  }
  lines.push(`${c.openTaskCta}: ${fullLink}`);
  return lines.join("\n");
}
