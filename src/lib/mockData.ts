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
  reportedAt: string;
  description: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  districtId?: string;
  districtName?: string;
  wardName?: string;
  beforeImage: string;
  afterImage?: string;
  fieldNotes?: string;
  rejectionNote?: string;
  assignedTo?: string;
  assignedToId?: string;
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
}

export interface HistoryEntry {
  at: string;
  by: string;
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

// ─── Mock Ward 24 Issues ──────────────────────────────────────────────────────
export const MOCK_ISSUES: MapPin[] = [
  {
    id: "1", ticketId: "#NGR-W24-8841", category: "pothole",
    title: "Deep Pothole on Bogadi Main Road",
    rootCause: "Heavy Rain Erosion", landmark: "Near Kuvempunagar Bus Stand",
    severity: "critical", priority: "critical_sla", status: "work_in_progress", confirmations: 11,
    reportedBy: "Ramesh K.", reportedAt: "2024-07-01T09:30:00",
    description: "Large pothole approximately 2ft wide blocking left lane near bus stand. Multiple two-wheelers have already fallen.",
    x: 310, y: 265, lat: 12.3098, lng: 76.6553,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    assignedTo: "Vikram S.", assignedToId: "MUN-JE-1042",
    deadline: "2024-07-05", assignedAt: "2024-07-01T12:00:00",
    workStartedAt: "2024-07-02T08:00:00",
    isMine: true,
    history: [
      { at: "2024-07-01T09:30:00", by: "Ramesh K.", role: "citizen", action: "Issue reported" },
      { at: "2024-07-01T12:00:00", by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S. — Priority: Critical SLA" },
      { at: "2024-07-02T08:00:00", by: "Vikram S.", role: "subordinate", action: "Acknowledged & started work" },
    ],
  },
  {
    id: "2", ticketId: "#NGR-W24-8792", category: "drainage",
    title: "Open Manhole Post Road Work",
    rootCause: "Improper Post-Repair Closing", landmark: "12th Cross, Kuvempunagar",
    severity: "high", priority: "urgent", status: "assigned", confirmations: 7,
    reportedBy: "Suma D.", reportedAt: "2024-07-02T14:15:00",
    description: "Drainage trench dug for pipe-laying left open without barricade for 3 days.",
    x: 420, y: 310, lat: 12.3085, lng: 76.6580,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    assignedTo: "Vikram S.", assignedToId: "MUN-JE-1042",
    deadline: "2024-07-06", assignedAt: "2024-07-02T16:00:00",
    isMine: true,
    history: [
      { at: "2024-07-02T14:15:00", by: "Suma D.", role: "citizen", action: "Issue reported" },
      { at: "2024-07-02T16:00:00", by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S." },
    ],
  },
  {
    id: "3", ticketId: "#NGR-W24-8710", category: "streetlight",
    title: "3 Consecutive Streetlights Non-Functional",
    rootCause: "Cable Fault", landmark: "Near Infosys Road Junction",
    severity: "high", priority: "urgent", status: "proof_uploaded", confirmations: 14,
    reportedBy: "Arjun M.", reportedAt: "2024-06-28T20:00:00",
    description: "Street from 8th Cross to 10th Cross completely dark after 8pm. Safety hazard.",
    x: 540, y: 220, lat: 12.3140, lng: 76.6610,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "Replaced faulty cable junction at pole #12. All 3 lights restored and tested.",
    assignedTo: "Meena R.", assignedToId: "MUN-JE-2031",
    deadline: "2024-07-03", assignedAt: "2024-06-29T09:00:00",
    workStartedAt: "2024-06-29T14:00:00",
    proofSubmittedAt: "2024-07-01T17:30:00",
    isMine: false,
    history: [
      { at: "2024-06-28T20:00:00", by: "Arjun M.", role: "citizen", action: "Issue reported" },
      { at: "2024-06-29T09:00:00", by: "Ward Supervisor", role: "authority", action: "Assigned to Meena R." },
      { at: "2024-06-29T14:00:00", by: "Meena R.", role: "subordinate", action: "Work started" },
      { at: "2024-07-01T17:30:00", by: "Meena R.", role: "subordinate", action: "Proof submitted — pending authority review" },
    ],
  },
  {
    id: "4", ticketId: "#NGR-W24-8650", category: "waste",
    title: "Garbage Dump Overflowing — 4 Days",
    rootCause: "Collection Vehicle Skipped Route", landmark: "Ward 24 Market, Kuvempunagar",
    severity: "high", priority: "normal", status: "resolved", confirmations: 22,
    reportedBy: "Priya S.", reportedAt: "2024-06-25T08:00:00",
    description: "Main market garbage bin overflowing for 4 consecutive days. Health hazard.",
    x: 350, y: 390, lat: 12.3062, lng: 76.6530,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "Cleared all accumulated waste. Arranged extra pickup schedule for next 2 weeks.",
    assignedWorkers: 4, approvalDate: "2024-06-27", completionDate: "2024-06-29",
    resolvedAt: "2024-06-29T16:00:00",
    isMine: false,
  },
  {
    id: "5", ticketId: "#NGR-W24-8580", category: "traffic",
    title: "Traffic Circle Chokepoint — Illegal Parking",
    rootCause: "Illegal Parking", landmark: "Kuvempunagar Circle",
    severity: "medium", priority: "normal", status: "resolved", confirmations: 18,
    reportedBy: "Ramesh K.", reportedAt: "2024-06-20T07:45:00",
    description: "Commercial vehicles illegally parked inside the circle causing peak-hour gridlock.",
    x: 460, y: 160, lat: 12.3155, lng: 76.6498,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&q=80",
    assignedWorkers: 2, approvalDate: "2024-06-22", completionDate: "2024-06-24",
    resolvedAt: "2024-06-24T14:00:00",
    isMine: true,
  },
  {
    id: "6", ticketId: "#NGR-W24-8821", category: "flyover",
    title: "Flyover Railing Structural Damage",
    rootCause: "Impact Damage from Heavy Vehicle", landmark: "Bogadi-Kuvempunagar Flyover",
    severity: "critical", priority: "critical_sla", status: "submitted", confirmations: 3,
    reportedBy: "Kiran T.", reportedAt: "2024-07-03T11:00:00",
    description: "Concrete railing on south side of flyover has 2m section collapsed after truck collision.",
    x: 580, y: 340, lat: 12.3010, lng: 76.6620,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=600&q=80",
    isMine: false,
  },
  {
    id: "7", ticketId: "#NGR-W24-8799", category: "pothole",
    title: "Cluster of Potholes Post-Monsoon",
    rootCause: "Bitumen Wash-Off", landmark: "Vijayanagar Extension Link Road",
    severity: "medium", priority: "normal", status: "reopened", confirmations: 9,
    reportedBy: "Nisha P.", reportedAt: "2024-06-30T16:20:00",
    description: "Post-monsoon pothole cluster spanning 50m stretch near the water tank.",
    x: 240, y: 340, lat: 12.3072, lng: 76.6478,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    rejectionNote: "Patches look temporary and substandard. Proper bitumen resurfacing required over full 50m stretch. Please redo with correct grade material.",
    assignedTo: "Vikram S.", assignedToId: "MUN-JE-1042",
    deadline: "2024-07-08",
    isMine: false,
    history: [
      { at: "2024-06-30T16:20:00", by: "Nisha P.", role: "citizen", action: "Issue reported" },
      { at: "2024-07-01T10:00:00", by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S." },
      { at: "2024-07-02T09:00:00", by: "Vikram S.", role: "subordinate", action: "Proof submitted" },
      { at: "2024-07-02T14:00:00", by: "Ward Supervisor", role: "authority", action: "Proof rejected — inadequate repair" },
    ],
  },
  {
    id: "8", ticketId: "#NGR-W24-8744", category: "drainage",
    title: "Silt Blockage Causing Street Flooding",
    rootCause: "Silt Blockage", landmark: "5th Main, Behind Kuvempunagar Park",
    severity: "high", priority: "urgent", status: "proof_uploaded", confirmations: 16,
    reportedBy: "Ramesh K.", reportedAt: "2024-06-26T12:00:00",
    description: "Storm drain silted causing street flooding during rain. 3 houses affected.",
    x: 390, y: 450, lat: 12.3045, lng: 76.6558,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "De-silted 80m stretch of storm drain. Flow capacity restored. Recommend quarterly cleaning.",
    assignedWorkers: 3, approvalDate: "2024-06-28",
    proofSubmittedAt: "2024-06-29T15:00:00",
    isMine: true,
  },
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
    description: "5% rebate on annual property tax. Valid until March 2025.",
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
  { key: "assigned",         label: "Assigned to Officer" },
  { key: "under_inspection", label: "Under Field Inspection" },
  { key: "work_in_progress", label: "Approved & Work Started" },
  { key: "proof_uploaded",   label: "After-Work Proof Uploaded" },
  { key: "resolved",         label: "Verified & Closed" },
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

// Subordinates list (for authority dispatch)
export interface Subordinate {
  id: string;
  name: string;
  empId: string;
  wardId: string;
  activeCount: number;
  avatar: string;
}

export const SUBORDINATES: Subordinate[] = [
  { id: "sub1", name: "Vikram S.",  empId: "MUN-JE-1042", wardId: "mys_03", activeCount: 2, avatar: "VS" },
  { id: "sub2", name: "Meena R.",   empId: "MUN-JE-2031", wardId: "mys_03", activeCount: 1, avatar: "MR" },
  { id: "sub3", name: "Raju P.",    empId: "MUN-JE-3014", wardId: "mys_03", activeCount: 0, avatar: "RP" },
  { id: "sub4", name: "Kavitha N.", empId: "MUN-JE-4007", wardId: "mys_03", activeCount: 3, avatar: "KN" },
];
