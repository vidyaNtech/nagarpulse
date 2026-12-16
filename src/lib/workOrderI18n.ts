import { AiFundMisuseAudit, AiIssueAnalysis, IssueCategory, IssuePriority, IssueStatus, MapPin } from "./mockData";

export type WorkOrderLang = "en" | "kn" | "hi";

export const WORK_ORDER_LANGS: { key: WorkOrderLang; label: string; speechLang: string }[] = [
  { key: "en", label: "English", speechLang: "en-IN" },
  { key: "kn", label: "ಕನ್ನಡ",   speechLang: "kn-IN" },
  { key: "hi", label: "हिंदी",   speechLang: "hi-IN" },
];

export interface WorkOrderUiCopy {
  headerBadge: string;
  municipalBanner: string;
  translateLabel: string;
  district: string;
  ward: string;
  ticket: string;
  category: string;
  priority: string;
  location: string;
  mapsPin: string;
  slaDeadline: string;
  assignedOfficer: string;
  issuedBy: string;
  problemSummary: string;
  problemDescription: string;
  aiSummaryTitle: string;
  requiredWorkers: string;
  materialsList: string;
  dailyBudget: string;
  permanentFixTitle: string;
  authorityInstructions: string;
  openTaskCta: string;
  oneTapFieldLinkTitle: string;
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
    municipalBanner: "NAGARPULSE · MUNICIPAL WORK ORDER",
    translateLabel: "Translate Work Order",
    district: "District",
    ward: "Ward",
    ticket: "Ticket",
    category: "Category",
    priority: "Priority",
    location: "Location",
    mapsPin: "Google Maps Pin",
    slaDeadline: "SLA Deadline",
    assignedOfficer: "Assigned Subordinate",
    issuedBy: "Verified & Issued By",
    problemSummary: "Problem Summary",
    problemDescription: "Problem Description",
    aiSummaryTitle: "NagaraPulse AI Work Plan",
    requiredWorkers: "Required Workers",
    materialsList: "Materials List (BOM)",
    dailyBudget: "Daily Est. Budget",
    permanentFixTitle: "Permanent Engineering Fix & Prevention Plan",
    authorityInstructions: "Authority Instructions",
    openTaskCta: "Upload Final Photo & Close Stage 1",
    oneTapFieldLinkTitle: "One-Tap Field Status & Final Photo Update Link",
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
    municipalBanner: "ನಗರಪಲ್ಸ್ · ಪುರಸಭಾ ಕಾರ್ಯ ಆದೇಶ",
    translateLabel: "ಕಾರ್ಯ ಆದೇಶ ಅನುವಾದ",
    district: "ಜಿಲ್ಲೆ",
    ward: "ವಾರ್ಡ್",
    ticket: "ಟಿಕೆಟ್",
    category: "ವಿಭಾಗ",
    priority: "ಆದ್ಯತೆ",
    location: "ಸ್ಥಳ",
    mapsPin: "ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ ಪಿನ್",
    slaDeadline: "SLA ಗಡುವು",
    assignedOfficer: "ನಿಯೋಜಿತ ಅಧಿಕಾರಿ",
    issuedBy: "ಪರಿಶೀಲಿಸಿ ನೀಡಿದವರು",
    problemSummary: "ಸಮಸ್ಯೆಯ ಸಾರಾಂಶ",
    problemDescription: "ಸಮಸ್ಯೆಯ ವಿವರಣೆ",
    aiSummaryTitle: "ನಗರಪಲ್ಸ್ AI ಕಾರ್ಯ ಯೋಜನೆ",
    requiredWorkers: "ಅಗತ್ಯವಿರುವ ಕಾರ್ಮಿಕರು",
    materialsList: "ಸಾಮಗ್ರಿಗಳ ಪಟ್ಟಿ (BOM)",
    dailyBudget: "ದೈನಂದಿನ ಅಂದಾಜು ವೆಚ್ಚ",
    permanentFixTitle: "ಶಾಶ್ವತ ತಾಂತ್ರಿಕ ಪರಿಹಾರ ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆ ಯೋಜನೆ",
    authorityInstructions: "ಅಧಿಕಾರಿಗಳ ಸೂಚನೆಗಳು",
    openTaskCta: "ಅಂತಿಮ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಮತ್ತು ಹಂತ 1 ಪೂರ್ಣಗೊಳಿಸಿ",
    oneTapFieldLinkTitle: "ಒನ್-ಟ್ಯಾಪ್ ಕ್ಷೇತ್ರ ಸ್ಥಿತಿ ಮತ್ತು ಅಂತಿಮ ಫೋಟೋ ಅಪ್‌ಡೇಟ್ ಲಿಂಕ್",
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
    municipalBanner: "नगरपल्स · नगरपालिका कार्य आदेश",
    translateLabel: "कार्य आदेश अनुवाद",
    district: "ज़िला",
    ward: "वार्ड",
    ticket: "टिकट",
    category: "श्रेणी",
    priority: "प्राथमिकता",
    location: "स्थान",
    mapsPin: "गूगल मैप्स पिन",
    slaDeadline: "SLA अंतिम तिथि",
    assignedOfficer: "नियुक्त अधिकारी",
    issuedBy: "सत्यापित व जारीकर्ता",
    problemSummary: "समस्या का सारांश",
    problemDescription: "समस्या का विवरण",
    aiSummaryTitle: "नगरपल्स AI कार्य योजना",
    requiredWorkers: "आवश्यक कर्मी",
    materialsList: "सामग्री सूची (BOM)",
    dailyBudget: "दैनिक अनुमानित बजट",
    permanentFixTitle: "स्थायी इंजीनियरिंग समाधान एवं रोकथाम योजना",
    authorityInstructions: "अधिकारी निर्देश",
    openTaskCta: "अंतिम फोटो अपलोड करें और चरण 1 पूरा करें",
    oneTapFieldLinkTitle: "वन-टैप फ़ील्ड स्थिति एवं अंतिम फोटो अपडेट लिंक",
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

export function translateWorkforceRole(role: string, lang: WorkOrderLang): string {
  if (lang === "en") return role;
  const knMap: Record<string, string> = {
    "Road Asphalt Technician": "ರಸ್ತೆ ಆಸ್ಫಾಲ್ಟ್ ತಂತ್ರಜ್ಞ",
    "Civil Helper / Compactor Operator": "ಸಿವಿಲ್ ಸಹಾಯಕ / ಕಾಂಪ್ಯಾಕ್ಟರ್ ಆಪರೇಟರ್",
    "Drainage & Desilting Technician": "ಒಳಚರಂಡಿ ಮತ್ತು ಹೂಳೆತ್ತುವ ತಂತ್ರಜ್ಞ",
    "Confined-Space Safety & PPE Standby": "ಸುರಕ್ಷತೆ ಮತ್ತು PPE ಸ್ಟ್ಯಾಂಡ್‌ಬೈ ಸಿಬ್ಬಂದಿ",
    "Sanitation & Silt Disposal Helper": "ನೈರ್ಮಲ್ಯ ಮತ್ತು ಹೂಳು ವಿಲೇವಾರಿ ಸಹಾಯಕ",
    "Licensed HT/LT Electrical Lineman": "ಪರವಾನಗಿ ಪಡೆದ HT/LT ವಿದ್ಯುತ್ ಲೈನ್‌ಮನ್",
    "Aerial Ladder / Ground Safety Assistant": "ಏರಿಯಲ್ ಏಣಿ / ಸುರಕ್ಷತಾ ಸಹಾಯಕ",
    "Cable Trench / Conduit Fitter": "ಕೇಬಲ್ ಟ್ರೆಂಚ್ / ಕಂಡ್ಯೂಟ್ ಫಿಟ್ಟರ್",
    "Solid Waste Clearance Crew": "ಘನತ್ಯಾಜ್ಯ ತೆರವು ತಂಡ",
    "Compactor Tipping Vehicle Driver": "ಕಾಂಪ್ಯಾಕ್ಟರ್ ವಾಹನ ಚಾಲಕ",
    "Traffic Engineering Technician": "ಸಂಚಾರ ಎಂಜಿನಿಯರಿಂಗ್ ತಂತ್ರಜ್ಞ",
    "Road Marking & Enforcement Marshall": "ರಸ್ತೆ ಗುರುತು ಮತ್ತು ನಿಯಂತ್ರಣ ಮಾರ್ಷಲ್",
    "Structural Civil Engineer": "ರಚನಾತ್ಮಕ ಸಿವಿಲ್ ಎಂಜಿನಿಯರ್",
    "Concrete & Welding Fabrication Crew": "ಕಾಂಕ್ರೀಟ್ ಮತ್ತು ವೆಲ್ಡಿಂಗ್ ತಂಡ",
    "Elevated Work Traffic Marshall": "ಎತ್ತರದ ಕಾಮಗಾರಿ ಸಂಚಾರ ಮಾರ್ಷಲ್",
    "Road Safety & Traffic Flagman": "ರಸ್ತೆ ಸುರಕ್ಷತೆ ಮತ್ತು ಟ್ರಾಫಿಕ್ ಫ್ಲ್ಯಾಗ್‌ಮನ್",
  };
  const hiMap: Record<string, string> = {
    "Road Asphalt Technician": "सड़क डामर तकनीशियन",
    "Civil Helper / Compactor Operator": "सिविल सहायक / कॉम्पैक्टर ऑपरेटर",
    "Drainage & Desilting Technician": "नाली एवं गाद निकासी तकनीशियन",
    "Confined-Space Safety & PPE Standby": "सीमित-स्थान सुरक्षा एवं PPE कर्मी",
    "Sanitation & Silt Disposal Helper": "स्वच्छता एवं गाद निपटान सहायक",
    "Licensed HT/LT Electrical Lineman": "लाइसेंस प्राप्त HT/LT विद्युत लाइनमैन",
    "Aerial Ladder / Ground Safety Assistant": "सीढ़ी / ग्राउंड सुरक्षा सहायक",
    "Cable Trench / Conduit Fitter": "केबल ट्रेंच / कंड्यूट फिटर",
    "Solid Waste Clearance Crew": "ठोस कचरा सफाई दल",
    "Compactor Tipping Vehicle Driver": "कॉम्पैक्टर टिपर वाहन चालक",
    "Traffic Engineering Technician": "ट्रैफ़िक इंजीनियरिंग तकनीशियन",
    "Road Marking & Enforcement Marshall": "सड़क मार्किंग एवं प्रवर्तन मार्शल",
    "Structural Civil Engineer": "संरचनात्मक सिविल इंजीनियर",
    "Concrete & Welding Fabrication Crew": "कंक्रीट एवं वेल्डिंग दल",
    "Elevated Work Traffic Marshall": "एलिवेटेड कार्य ट्रैफ़िक मार्शल",
    "Road Safety & Traffic Flagman": "सड़क सुरक्षा एवं ट्रैफ़िक फ्लैगमैन",
  };
  return (lang === "kn" ? knMap[role] : hiMap[role]) ?? role;
}

export function translateMaterialName(name: string, lang: WorkOrderLang): string {
  if (lang === "en") return name;
  const knMap: Record<string, string> = {
    "VG-30 Hot-Mix Bitumen Concrete": "VG-30 ಹಾಟ್-ಮಿಕ್ಸ್ ಬಿಟುಮೆನ್ ಕಾಂಕ್ರೀಟ್",
    "WMM Crushed Aggregate Base": "WMM ಕ್ರಷ್ಡ್ ಅಗ್ರಿಗೇಟ್ ಬೇಸ್",
    "RS-1 Bitumen Tack Coat Emulsion": "RS-1 ಬಿಟುಮೆನ್ ಟ್ಯಾಕ್ ಕೋಟ್ ಎಮಲ್ಷನ್",
    "Precast Heavy-Duty RCC Slabs / Grating": "ಪ್ರೀಕಾಸ್ಟ್ ಹೆವಿ-ಡ್ಯೂಟಿ RCC ಸ್ಲ್ಯಾಬ್‌ಗಳು",
    "Hydraulic Jetting / Suction Pump Rig": "ಹೈಡ್ರಾಲಿಕ್ ಜೆಟ್ಟಿಂಗ್ / ಸಕ್ಷನ್ ಪಂಪ್",
    "Cement Mortar & Disinfectant Lime Pack": "ಸಿಮೆಂಟ್ ಗಾರೆ ಮತ್ತು ಸೋಂಕುನಿವಾರಕ ಸುಣ್ಣ",
    "90W IP66 Surge-Protected LED Fixture": "90W IP66 ಸರ್ಜ್-ಪ್ರೊಟೆಕ್ಟೆಡ್ LED ದೀಪ",
    "4-Core Armoured Copper Feeder Cable": "4-ಕೋರ್ ಆರ್ಮರ್ಡ್ ತಾಮ್ರದ ಕೇಬಲ್",
    "Weatherproof MCB Junction Box & Earthing Kit": "ವಾಟರ್‌ಪ್ರೂಫ್ MCB ಜಂಕ್ಷನ್ ಬಾಕ್ಸ್ ಮತ್ತು ಅರ್ಥಿಂಗ್",
    "Tipper / Compactor Haulage Trip": "ಟಿಪ್ಪರ್ / ಕಾಂಪ್ಯಾಕ್ಟರ್ ಸಾಗಣೆ ಟ್ರಿಪ್",
    "Chlorinated Bleaching & Bio-Sanitizer": "ಕ್ಲೋರಿನೇಟೆಡ್ ಬ್ಲೀಚಿಂಗ್ ಮತ್ತು ಬಯೋ-ಸ್ಯಾನಿಟೈಸರ್",
    "240L HDPE Twin-Bin / Signage Plate": "240L HDPE ಟ್ವಿನ್-ಬಿನ್ / ಸೂಚನಾ ಫಲಕ",
    "Thermoplastic Lane Paint & Glass Beads": "ಥರ್ಮೋಪ್ಲಾಸ್ಟಿಕ್ ಲೇನ್ ಪೇಂಟ್",
    "Reflective Spring Posts / Safety Cones": "ಪ್ರತಿಫಲಕ ಸ್ಪ್ರಿಂಗ್ ಪೋಸ್ಟ್ / ಸುರಕ್ಷತಾ ಕೋನ್",
    "Signal Relay / Loop Sensor Servicing": "ಸಿಗ್ನಲ್ ರಿಲೇ / ಲೂಪ್ ಸೆನ್ಸರ್ ಸೇವೆ",
    "Galvanized Crash-Barrier / Railing Section": "ಗ್ಯಾಲ್ವನೈಸ್ಡ್ ಕ್ರ್ಯಾಶ್-ಬ್ಯಾರಿಯರ್ / ರೇಲಿಂಗ್",
    "M30 Non-Shrink Structural Grout & Rebar": "M30 ಸ್ಟ್ರಕ್ಚರಲ್ ಗ್ರೌಟ್ ಮತ್ತು ರೀಬಾರ್",
    "Reflective Warning Barricades & Boom Lift": "ಪ್ರತಿಫಲಕ ಬ್ಯಾರಿಕೇಡ್ ಮತ್ತು ಬೂಮ್ ಲಿಫ್ಟ್",
  };
  const hiMap: Record<string, string> = {
    "VG-30 Hot-Mix Bitumen Concrete": "VG-30 हॉट-मिक्स बिटुमेन कंक्रीट",
    "WMM Crushed Aggregate Base": "WMM क्रश्ड एग्रीगेट बेस",
    "RS-1 Bitumen Tack Coat Emulsion": "RS-1 बिटुमेन टैक कोट इमल्शन",
    "Precast Heavy-Duty RCC Slabs / Grating": "प्रीकास्ट हेवी-ड्यूटी RCC स्लैब / जाली",
    "Hydraulic Jetting / Suction Pump Rig": "हाइड्रोलिक जेटिंग / सक्शन पंप रिग",
    "Cement Mortar & Disinfectant Lime Pack": "सीमेंट मोर्टार एवं कीटाणुनाशक चूना पैक",
    "90W IP66 Surge-Protected LED Fixture": "90W IP66 सर्ज-प्रोटेक्टेड LED लाइट",
    "4-Core Armoured Copper Feeder Cable": "4-कोर आर्मर्ड कॉपर फीडर केबल",
    "Weatherproof MCB Junction Box & Earthing Kit": "वॉटरप्रूफ MCB जंक्शन बॉक्स एवं अर्थिंग किट",
    "Tipper / Compactor Haulage Trip": "टिपर / कॉम्पैक्टर ढुलाई ट्रिप",
    "Chlorinated Bleaching & Bio-Sanitizer": "क्लोरीनेटेड ब्लीचिंग एवं बायो-सैनिटाइज़र",
    "240L HDPE Twin-Bin / Signage Plate": "240L HDPE ट्विन-बिन / साइन प्लेट",
    "Thermoplastic Lane Paint & Glass Beads": "थर्मोप्लास्टिक लेन पेंट एवं ग्लास बीड्स",
    "Reflective Spring Posts / Safety Cones": "रिफ्लेक्टिव स्प्रिंग पोस्ट / सेफ्टी कोन",
    "Signal Relay / Loop Sensor Servicing": "सिग्नल रिले / लूप सेंसर सर्विसिंग",
    "Galvanized Crash-Barrier / Railing Section": "गैल्वनाइज्ड क्रैश-बैरियर / रेलिंग सेक्शन",
    "M30 Non-Shrink Structural Grout & Rebar": "M30 नॉन-श्रिंक स्ट्रक्चरल ग्राउट व रीबार",
    "Reflective Warning Barricades & Boom Lift": "रिफ्लेक्टिव बैरिकेड्स एवं बूम लिफ्ट",
  };
  return (lang === "kn" ? knMap[name] : hiMap[name]) ?? name;
}

export function translateAuditSummary(audit: AiFundMisuseAudit, lang: WorkOrderLang): string {
  if (lang === "en") return audit.summary;
  const base = `₹${audit.baselineEstimateInr.toLocaleString("en-IN")}`;
  const claimed = audit.claimedExpenseInr ? `₹${audit.claimedExpenseInr.toLocaleString("en-IN")}` : "";

  if (lang === "kn") {
    if (!audit.claimedExpenseInr) {
      return `AI ದೈನಂದಿನ ವೆಚ್ಚದ ಮಾನದಂಡ ${base} ರಲ್ಲಿ ನಿಗದಿಯಾಗಿದೆ. ಕ್ಷೇತ್ರ ವೆಚ್ಚದ ಬಿಲ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ.`;
    }
    if (audit.status === "flagged") {
      return `ಸಂಭಾವ್ಯ ಹಣಕಾಸು ದುರುಪಯೋಗ ಪತ್ತೆ: ಕ್ಲೈಮ್ ಮಾಡಿದ ${claimed} ಮೊತ್ತವು AI ಅಂದಾಜು (${base}) ಗಿಂತ +${audit.variancePct}% ಹೆಚ್ಚಾಗಿದೆ. ಅನುಮೋದನೆಗೆ ಮುನ್ನ ಬಿಲ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.`;
    }
    if (audit.status === "watch") {
      return `ವೆಚ್ಚ ವ್ಯತ್ಯಾಸ ಎಚ್ಚರಿಕೆ: ಕ್ಲೈಮ್ ಮಾಡಿದ ${claimed} (AI ಅಂದಾಜು ${base}, ${audit.variancePct}%). ಮಾರಾಟಗಾರರ ರಶೀದಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.`;
    }
    return `AI ಮಾನದಂಡದ ಒಳಗಿದೆ: ಕ್ಲೈಮ್ ಮಾಡಿದ ${claimed} (${audit.variancePct}% vs ${base}) ನಗರಪಲ್ಸ್ ಲೆಕ್ಕಪರಿಶೋಧನೆಯಲ್ಲಿ ಉತ್ತೀರ್ಣವಾಗಿದೆ.`;
  }

  if (!audit.claimedExpenseInr) {
    return `AI दैनिक लागत मानक ${base} पर तय है। ऑडिट हेतु फ़ील्ड व्यय बिल की प्रतीक्षा है।`;
  }
  if (audit.status === "flagged") {
    return `संभावित धन दुरुपयोग चिह्नित: दावा की गई राशि ${claimed} AI अनुमान (${base}) से +${audit.variancePct}% अधिक है। स्वीकृति से पहले बिल सत्यापित करें।`;
  }
  if (audit.status === "watch") {
    return `लागत विचलन निगरानी: दावा ${claimed} (AI अनुमान ${base}, ${audit.variancePct}%)। विक्रेता चालान जाँचें।`;
  }
  return `AI मानक के अनुरूप: दावा ${claimed} (${audit.variancePct}% बनाम ${base}) नगरपल्स ऑडिट में पास है।`;
}

export function translateWorkersSummary(ai: AiIssueAnalysis | undefined, fallbackWorkers: number | undefined, lang: WorkOrderLang): string {
  const count = ai?.workforce.totalWorkers ?? fallbackWorkers ?? 2;
  const days = ai?.workforce.estimatedDurationDays ?? 1;
  if (!ai || lang === "en") {
    const roleList = ai?.workforce.roles.map((r) => `${r.count}× ${r.role}`).join(", ");
    return roleList ? `${count} workers (${days}d): ${roleList}` : `${count} workers (${days}d)`;
  }
  if (lang === "kn") {
    const roleHint = ai.workforce.roles.map((r) => `${r.count}× ${translateWorkforceRole(r.role, "kn")}`).join(", ");
    return `ಒಟ್ಟು ${count} ಸಿಬ್ಬಂದಿ (${days} ದಿನ) — ${roleHint}`;
  }
  const roleHint = ai.workforce.roles.map((r) => `${r.count}× ${translateWorkforceRole(r.role, "hi")}`).join(", ");
  return `कुल ${count} कर्मी (${days} दिन) — ${roleHint}`;
}

export function translateMaterialsSummary(
  ai: AiIssueAnalysis | undefined,
  fallbackMaterialsText: string | undefined,
  lang: WorkOrderLang,
): string {
  const base =
    ai?.materials.map((m) => `${translateMaterialName(m.name, lang)} (${m.quantity})`).join(", ") ??
    fallbackMaterialsText ??
    "";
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
  const materialsText = translateMaterialsSummary(record.aiAnalysis, record.aiMaterialsText, lang);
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
  if (record.instructions) {
    lines.push(`${c.authorityInstructions}: ${record.instructions}`);
  }
  lines.push(`${c.openTaskCta}: ${fullLink}`);
  return lines.join("\n");
}
