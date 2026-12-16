export type IssueStatus =
  | "submitted"
  | "assigned"
  | "under_inspection"
  | "work_in_progress"
  | "proof_uploaded"
  | "pending_approval"
  | "resolved"
  | "reopened";

export type IssueSeverity = "low" | "medium" | "high" | "critical";
export type IssuePriority = "normal" | "urgent" | "critical_sla";

export type IssueCategory =
  | "pothole"
  | "traffic"
  | "streetlight"
  | "waste"
  | "drainage"
  | "flyover";

export interface MapPin {
  id: string;
  ticketId: string;
  category: IssueCategory;
  title: string;
  rootCause: string;
  landmark: string;
  severity: IssueSeverity;
  priority?: IssuePriority;
  status: IssueStatus;
  confirmations: number;
  reportedBy: string;
  reporterName?: string;
  reportedByMobile?: string;
  reporterId?: string;
  reporterPhone?: string;
  reportedAt: string;
  description: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  districtId?: string;
  districtName?: string;
  wardId?: string;
  wardNumber?: string;
  wardName?: string;
  ward?: string;
  categoryIcon?: string;
  beforeImage: string;
  afterImage?: string;
  fieldNotes?: string;
  claimedExpenseInr?: number;
  expenseBillNote?: string;
  expenseReceipts?: { name: string; dataUrl: string }[];
  rejectionNote?: string;
  assignedWard?: string;
  assignedTo?: string;
  assignedToId?: string;
  assignedToMobile?: string;
  assignedSubordinateId?: string;
  assignedSubordinateName?: string;
  assignedSubordinatePhone?: string;
  assignedBy?: string;
  assignedById?: string;
  authorityVerifiedAt?: string;
  authorityVerifiedBy?: string;
  authorityVerifiedById?: string;
  resolvedBy?: string;
  resolvedById?: string;
  dispatchToken?: string;
  dispatchLink?: string;
  dispatchNotes?: string;
  dispatchedAt?: string;
  aiAnalysis?: AiIssueAnalysis;
  deadline?: string;           // ISO date string — authority-set SLA target
  assignedAt?: string;
  workStartedAt?: string;
  proofSubmittedAt?: string;
  resolvedAt?: string;
  // geo-fence on proof submission
  proofLat?: number;
  proofLng?: number;
  proofGeoVerified?: boolean;  // true = on-site, false = mismatch
  proofGeoDistanceM?: number;  // metres from report pin
  assignedWorkers?: number;
  approvalDate?: string;
  completionDate?: string;
  isMine?: boolean;
  history?: HistoryEntry[];
  comments?: IssueComment[];
  // citizen post-resolution feedback
  citizenRating?: number;        // 1-5 stars
  citizenFeedback?: string;      // text feedback
  ratedAt?: string;              // ISO timestamp when citizen submitted rating
  // official delay & time-extension updates
  extraTimeHours?: number;
  extraTimeLabel?: string;
  delayReason?: string;
  delayUpdatedAt?: string;
  delayUpdatedBy?: string;
  delayUpdatedByRole?: "authority" | "subordinate";
  delayReports?: DelayReportEntry[];
  updatedAt?: string;            // ISO timestamp for cross-device sync (latest wins)
}

export interface DelayReportEntry {
  id: string;
  at: string;
  by: string;
  empId?: string;
  role: "authority" | "subordinate";
  reason: string;
  extraHours: number;
  extraTimeLabel: string;
}

export interface IssueComment {
  id: string;
  at: string;
  by: string;
  authorPhone?: string;
  text: string;
}

export interface AiMaterialItem {
  name: string;
  quantity: string;
  unitCostInr: number;
  lineTotalInr: number;
}

export interface AiFundAuditRuleResult {
  rule: string;
  status: "pass" | "watch" | "flagged";
  detail: string;
}

export interface AiFundMisuseAudit {
  status: "normal" | "watch" | "flagged";
  baselineEstimateInr: number;
  claimedExpenseInr?: number;
  variancePct?: number;
  excessInr?: number;
  summary: string;
  auditRules?: AiFundAuditRuleResult[];
}

export interface AiIssueAnalysis {
  analyzedAt: string;
  rateDateIndex: string;
  dailyRateMultiplier: number;
  imageSignalSummary: string;
  complexityScore: number;
  workforce: {
    totalWorkers: number;
    roles: { role: string; count: number; dailyWageInr: number; reason: string }[];
    estimatedDurationDays: number;
  };
  materials: AiMaterialItem[];
  materialCostInr: number;
  laborCostInr: number;
  safetyContingencyInr: number;
  estimatedTotalCostInr: number;
  permanentFixPlan: string;
  locationBreakdown: {
    district: string;
    wardNumber: string;
    wardName: string;
    landmark: string;
    lat: number;
    lng: number;
    googleMapsUrl: string;
  };
  fundMisuseAudit: AiFundMisuseAudit;
}

export interface HistoryEntry {
  at: string;
  by: string;
  empId?: string;
  designation?: string;
  role: "citizen" | "subordinate" | "authority";
  action: string;
  note?: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  avatar: string;
  points: number;
  tier: string;
  resolved: number;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  icon: string;
  available: boolean;
}

// ─── Issue list starts empty — only real user-submitted reports appear ─────────
export const MOCK_ISSUES: MapPin[] = [
];

// ─── Civic Score Data ─────────────────────────────────────────────────────────
// Breakdown rule: each row contributes (pointsEach × count) pts.
// Sum: 200×2 + 100×3 + 2×15 + 50×4 + 100×2 = 400+300+30+200+200 = 1130... need 1250.
// Using: 200×2=400, 100×2=200, 10×15=150, 50×2=100, 200×2=400 → 400+200+150+100+400=1250 ✓
export const CIVIC_SCORE = {
  current: 1250,
  tier: "Gold Civic Guardian",
  nextMilestone: 1500,
  nextTierName: "Platinum Urban Steward",
  // pointsEach × count = subtotal; all subtotals sum to current (1,250)
  breakdown: [
    { label: "Critical Issue Resolved",        pointsEach: 200, count: 2, subtotal: 400 },
    { label: "High Impact Resolved",            pointsEach: 100, count: 2, subtotal: 200 },
    { label: "Community Confirmations Given",   pointsEach:  10, count: 15, subtotal: 150 },
    { label: "Timely Verification",             pointsEach:  50, count: 2, subtotal: 100 },
    { label: "Early Reporter Bonus",            pointsEach: 200, count: 2, subtotal: 400 },
  ],
};

// ─── Leaderboard ──────────────────────────────────────────────────────────────
export const LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, name: "Priya S.", avatar: "PS", points: 2840, tier: "Platinum", resolved: 14 },
  { rank: 2, name: "Arjun M.", avatar: "AM", points: 2210, tier: "Platinum", resolved: 11 },
  { rank: 3, name: "Ramesh K.", avatar: "RK", points: 1250, tier: "Gold", resolved: 7 },
  { rank: 4, name: "Suma D.", avatar: "SD", points: 980, tier: "Gold", resolved: 5 },
  { rank: 5, name: "Nisha P.", avatar: "NP", points: 740, tier: "Silver", resolved: 4 },
  { rank: 6, name: "Kiran T.", avatar: "KT", points: 510, tier: "Silver", resolved: 3 },
  { rank: 7, name: "Meera J.", avatar: "MJ", points: 380, tier: "Bronze", resolved: 2 },
];

// ─── Rewards ──────────────────────────────────────────────────────────────────
export const REWARDS: Reward[] = [
  {
    id: "r1",
    title: "Property Tax Rebate Voucher",
    description: "5% rebate on annual property tax. Valid until March 2027.",
    pointsCost: 2000,
    icon: "🏛️",
    available: false,
  },
  {
    id: "r2",
    title: "City Transit Pass Credit",
    description: "₹200 KSRTC bus pass credit loaded to your Namma Metro card.",
    pointsCost: 500,
    icon: "🚌",
    available: true,
  },
  {
    id: "r3",
    title: "Official Civic Champion Certificate",
    description:
      "Digital certificate from the Municipal Commissioner recognizing your contributions.",
    pointsCost: 1000,
    icon: "🏆",
    available: true,
  },
  {
    id: "r4",
    title: "Water Bill Discount",
    description: "₹150 discount on next quarterly water bill.",
    pointsCost: 300,
    icon: "💧",
    available: true,
  },
];

// ─── Root causes by category ──────────────────────────────────────────────────
export const ROOT_CAUSES: Record<IssueCategory, string[]> = {
  pothole: ["Heavy Rain Erosion", "Bitumen Wash-Off", "Heavy Vehicle Damage", "Poor Repair Quality"],
  traffic: ["Illegal Parking", "Road Dig-Up", "Signal Failure", "Waterlogging", "Encroachment"],
  streetlight: ["Cable Fault", "Bulb Failure", "Vandalism", "Timer Malfunction", "Power Supply Issue"],
  waste: ["Collection Vehicle Skipped Route", "Bin Overflow", "Illegal Dumping", "Bin Damaged"],
  drainage: ["Improper Post-Repair Closing", "Silt Blockage", "Open Manhole", "Pipe Burst", "Design Flaw"],
  flyover: ["Impact Damage from Heavy Vehicle", "Structural Fatigue", "Material Failure", "Water Seepage"],
};

export const SEVERITY_POINTS: Record<IssueSeverity, number> = {
  low: 25,
  medium: 50,
  high: 100,
  critical: 200,
};

export const STATUS_STAGES = [
  { key: "submitted",        label: "Submitted" },
  { key: "assigned",         label: "Ward Officer Assigned" },
  { key: "work_in_progress", label: "Field Work Active" },
  { key: "proof_uploaded",   label: "Pending Authority Verify" },
  { key: "pending_approval", label: "Pending Citizen Confirm" },
  { key: "resolved",         label: "Closed / Resolved" },
] as const;

// ─── SLA: base hours per category ─────────────────────────────────────────────
export const SLA_HOURS_BY_CATEGORY: Record<IssueCategory, number> = {
  pothole:     72,
  traffic:     24,
  streetlight: 48,
  waste:       36,
  drainage:    48,
  flyover:     12,
};

// Priority multipliers (lower = faster SLA)
export const SLA_PRIORITY_MULTIPLIER: Record<NonNullable<IssuePriority>, number> = {
  normal:       1.0,
  urgent:       0.5,
  critical_sla: 0.25,
};

// Confirmation thresholds that trigger automatic priority escalation
export const ESCALATION_THRESHOLDS = [
  { confirmations: 5,  newPriority: "urgent"       as IssuePriority },
  { confirmations: 10, newPriority: "critical_sla" as IssuePriority },
];

export type FieldDepartment =
  | "Road Maintenance"
  | "Streetlight/Electrical"
  | "Water Supply"
  | "Sanitation/Drainage";

export const FIELD_DEPARTMENTS: FieldDepartment[] = [
  "Road Maintenance",
  "Streetlight/Electrical",
  "Water Supply",
  "Sanitation/Drainage",
];

export const CATEGORY_TO_DEPARTMENTS: Record<IssueCategory, FieldDepartment[]> = {
  pothole:     ["Road Maintenance"],
  traffic:     ["Road Maintenance"],
  flyover:     ["Road Maintenance"],
  streetlight: ["Streetlight/Electrical"],
  waste:       ["Sanitation/Drainage"],
  drainage:    ["Sanitation/Drainage", "Water Supply"],
};

// Subordinates list (for authority dispatch & ward field staff roster)
export interface Subordinate {
  id: string;
  name: string;
  empId: string;
  mobile: string;
  designation: string;
  department: FieldDepartment;
  districtId?: string;
  districtName?: string;
  wardNumber?: string;
  wardId: string;
  wardName: string;
  activeCount: number;
  rating: number;
  isActive: boolean;
  avatar: string;
}

export const SUBORDINATES: Subordinate[] = [
  {
    id: "sub1",
    name: "Vikram S.",
    empId: "MYS-WD24-JE",
    mobile: "7337760591",
    designation: "Ward 24 Dedicated Field Engineer",
    department: "Road Maintenance",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardNumber: "24",
    wardId: "mys_03",
    wardName: "Ward 24 • Kuvempunagar",
    activeCount: 2,
    rating: 4.8,
    isActive: true,
    avatar: "VS",
  },
  {
    id: "sub2",
    name: "Meena R.",
    empId: "MYS-WD10-JE",
    mobile: "8431336530",
    designation: "Ward 10 Dedicated Field Engineer",
    department: "Road Maintenance",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardNumber: "10",
    wardId: "mys_02",
    wardName: "Ward 10 • Bogadi",
    activeCount: 0,
    rating: 4.9,
    isActive: true,
    avatar: "MR",
  },
  {
    id: "sub3",
    name: "Raju P.",
    empId: "MYS-WD05-JE",
    mobile: "8431344179",
    designation: "Ward 5 Dedicated Field Engineer",
    department: "Sanitation/Drainage",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardNumber: "5",
    wardId: "mys_01",
    wardName: "Ward 5 • Vijayanagar",
    activeCount: 0,
    rating: 4.8,
    isActive: true,
    avatar: "RP",
  },
  {
    id: "sub4",
    name: "Lakshmi V.",
    empId: "BLR-WD11-JE",
    mobile: "8618130718",
    designation: "Ward 11 Dedicated Field Engineer",
    department: "Road Maintenance",
    districtId: "bengaluru_urban",
    districtName: "Bengaluru Urban",
    wardNumber: "11",
    wardId: "bng_03",
    wardName: "Ward 11 • Jayanagar",
    activeCount: 0,
    rating: 4.9,
    isActive: true,
    avatar: "LV",
  },
  {
    id: "sub5",
    name: "Manjunath B.",
    empId: "BLR-WD58-JE",
    mobile: "7337760591",
    designation: "Ward 58 Dedicated Field Engineer",
    department: "Sanitation/Drainage",
    districtId: "bengaluru_urban",
    districtName: "Bengaluru Urban",
    wardNumber: "58",
    wardId: "bng_10",
    wardName: "Ward 58 • Koramangala",
    activeCount: 0,
    rating: 4.8,
    isActive: true,
    avatar: "MB",
  },
  {
    id: "sub6",
    name: "Suresh G.",
    empId: "SHV-WD22-JE",
    mobile: "8431336530",
    designation: "Ward 22 Dedicated Field Engineer",
    department: "Road Maintenance",
    districtId: "shivamogga",
    districtName: "Shivamogga",
    wardNumber: "22",
    wardId: "shv_04",
    wardName: "Ward 22 • Nehru Nagar",
    activeCount: 1,
    rating: 4.7,
    isActive: true,
    avatar: "SG",
  },
  {
    id: "sub7",
    name: "Kavitha N.",
    empId: "SHV-WD15-JE",
    mobile: "8431344179",
    designation: "Ward 15 Dedicated Field Engineer",
    department: "Water Supply",
    districtId: "shivamogga",
    districtName: "Shivamogga",
    wardNumber: "15",
    wardId: "shv_03",
    wardName: "Ward 15 • Vinobanagar",
    activeCount: 1,
    rating: 4.7,
    isActive: true,
    avatar: "KN",
  },
];
