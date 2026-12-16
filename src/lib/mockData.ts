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

// Relative timestamp helpers so demo seed data stays fresh (hours / 1-3 days ago)
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 3_600_000).toISOString();
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// ─── Mock Ward 24 & Shivamogga Issues ─────────────────────────────────────────
export const MOCK_ISSUES: MapPin[] = [
  {
    id: "1", ticketId: "#NGR-W24-8841", category: "pothole",
    title: "Deep Pothole on Bogadi Main Road",
    rootCause: "Heavy Rain Erosion", landmark: "Near Kuvempunagar Bus Stand",
    severity: "critical", priority: "critical_sla", status: "work_in_progress", confirmations: 11,
    reportedBy: "Ramesh K.", reportedByMobile: "9000000001", reporterId: "seed_comm_1", reporterPhone: "9000000001",
    reportedAt: hoursAgo(10),
    description: "Large pothole approximately 2ft wide blocking left lane near bus stand. Multiple two-wheelers have already fallen.",
    x: 310, y: 265, lat: 12.3098, lng: 76.6553,
    districtId: "mysuru", districtName: "Mysuru", wardId: "mys_03", wardNumber: "24", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    assignedTo: "Vikram S.", assignedToId: "MYS-WD24-JE",
    deadline: daysFromNow(2), assignedAt: hoursAgo(8),
    workStartedAt: hoursAgo(6),
    isMine: false,
    history: [
      { at: hoursAgo(10), by: "Ramesh K.", role: "citizen", action: "Issue reported" },
      { at: hoursAgo(8), by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S. — Priority: Critical SLA" },
      { at: hoursAgo(6), by: "Vikram S.", role: "subordinate", action: "Acknowledged & started work" },
    ],
  },
  {
    id: "2", ticketId: "#NGR-W24-8792", category: "drainage",
    title: "Open Manhole Post Road Work",
    rootCause: "Improper Post-Repair Closing", landmark: "12th Cross, Kuvempunagar",
    severity: "high", priority: "urgent", status: "assigned", confirmations: 7,
    reportedBy: "Suma D.", reportedByMobile: "9000000002", reporterId: "seed_comm_2", reporterPhone: "9000000002",
    reportedAt: hoursAgo(18),
    description: "Drainage trench dug for pipe-laying left open without barricade for 2 days.",
    x: 420, y: 310, lat: 12.3085, lng: 76.6580,
    districtId: "mysuru", districtName: "Mysuru", wardId: "mys_03", wardNumber: "24", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    assignedTo: "Vikram S.", assignedToId: "MYS-WD24-JE",
    deadline: daysFromNow(3), assignedAt: hoursAgo(14),
    isMine: false,
    history: [
      { at: hoursAgo(18), by: "Suma D.", role: "citizen", action: "Issue reported" },
      { at: hoursAgo(14), by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S." },
    ],
  },
  {
    id: "3", ticketId: "#NGR-W24-8710", category: "streetlight",
    title: "3 Consecutive Streetlights Non-Functional",
    rootCause: "Cable Fault", landmark: "Near Infosys Road Junction",
    severity: "high", priority: "urgent", status: "proof_uploaded", confirmations: 14,
    reportedBy: "Arjun M.", reportedByMobile: "9000000003", reporterId: "seed_comm_3", reporterPhone: "9000000003",
    reportedAt: hoursAgo(32),
    description: "Street from 8th Cross to 10th Cross completely dark after 8pm. Safety hazard.",
    x: 540, y: 220, lat: 12.3140, lng: 76.6610,
    districtId: "mysuru", districtName: "Mysuru", wardId: "mys_03", wardNumber: "24", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "Replaced faulty cable junction at pole #12. All 3 lights restored and tested.",
    assignedTo: "Vikram S.", assignedToId: "MYS-WD24-JE",
    deadline: daysFromNow(1), assignedAt: hoursAgo(26),
    workStartedAt: hoursAgo(20),
    proofSubmittedAt: hoursAgo(2),
    isMine: false,
    history: [
      { at: hoursAgo(32), by: "Arjun M.", role: "citizen", action: "Issue reported" },
      { at: hoursAgo(26), by: "Ward Supervisor", role: "authority", action: "Assigned to Meena R." },
      { at: hoursAgo(20), by: "Meena R.", role: "subordinate", action: "Work started" },
      { at: hoursAgo(2), by: "Meena R.", role: "subordinate", action: "Proof submitted — pending authority review" },
    ],
  },
  {
    id: "4", ticketId: "#NGR-W24-8650", category: "waste",
    title: "Garbage Dump Overflowing — 3 Days",
    rootCause: "Collection Vehicle Skipped Route", landmark: "Ward 24 Market, Kuvempunagar",
    severity: "high", priority: "normal", status: "resolved", confirmations: 22,
    reportedBy: "Priya S.", reportedByMobile: "9000000004", reporterId: "seed_comm_4", reporterPhone: "9000000004",
    reportedAt: hoursAgo(68),
    description: "Main market garbage bin overflowing for 3 consecutive days. Health hazard.",
    x: 350, y: 390, lat: 12.3062, lng: 76.6530,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "Cleared all accumulated waste. Arranged extra pickup schedule for next 2 weeks.",
    assignedWorkers: 4, approvalDate: daysFromNow(-2), completionDate: daysFromNow(-1),
    resolvedAt: hoursAgo(22),
    citizenRating: 5,
    citizenFeedback: "Cleared promptly and area was sanitized.",
    isMine: false,
  },
  {
    id: "5", ticketId: "#NGR-W24-8580", category: "traffic",
    title: "Traffic Circle Chokepoint — Illegal Parking",
    rootCause: "Illegal Parking", landmark: "Kuvempunagar Circle",
    severity: "medium", priority: "normal", status: "resolved", confirmations: 18,
    reportedBy: "Ramesh K.", reportedByMobile: "9000000005", reporterId: "seed_comm_5", reporterPhone: "9000000005",
    reportedAt: hoursAgo(70),
    description: "Commercial vehicles illegally parked inside the circle causing peak-hour gridlock.",
    x: 460, y: 160, lat: 12.3155, lng: 76.6498,
    districtId: "mysuru", districtName: "Mysuru", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&q=80",
    assignedWorkers: 2, approvalDate: daysFromNow(-2), completionDate: daysFromNow(-1),
    resolvedAt: hoursAgo(30),
    citizenRating: 4,
    isMine: false,
  },
  {
    id: "6", ticketId: "#NGR-W24-8821", category: "flyover",
    title: "Flyover Railing Structural Damage",
    rootCause: "Impact Damage from Heavy Vehicle", landmark: "Bogadi-Kuvempunagar Flyover",
    severity: "critical", priority: "critical_sla", status: "submitted", confirmations: 3,
    reportedBy: "Kiran T.", reportedByMobile: "9000000006", reporterId: "seed_comm_6", reporterPhone: "9000000006",
    reportedAt: hoursAgo(3),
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
    reportedBy: "Nisha P.", reportedByMobile: "9000000007", reporterId: "seed_comm_7", reporterPhone: "9000000007",
    reportedAt: hoursAgo(42),
    description: "Post-monsoon pothole cluster spanning 50m stretch near the water tank.",
    x: 240, y: 340, lat: 12.3072, lng: 76.6478,
    districtId: "mysuru", districtName: "Mysuru", wardId: "mys_03", wardNumber: "24", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    rejectionNote: "Patches look temporary and substandard. Proper bitumen resurfacing required over full 50m stretch. Please redo with correct grade material.",
    assignedTo: "Vikram S.", assignedToId: "MYS-WD24-JE",
    deadline: daysFromNow(2), assignedAt: hoursAgo(36),
    isMine: false,
    history: [
      { at: hoursAgo(42), by: "Nisha P.", role: "citizen", action: "Issue reported" },
      { at: hoursAgo(36), by: "Ward Supervisor", role: "authority", action: "Assigned to Vikram S." },
      { at: hoursAgo(20), by: "Vikram S.", role: "subordinate", action: "Proof submitted" },
      { at: hoursAgo(12), by: "Ward Supervisor", role: "authority", action: "Proof rejected — inadequate repair" },
    ],
  },
  {
    id: "8", ticketId: "#NGR-W24-8744", category: "drainage",
    title: "Silt Blockage Causing Street Flooding",
    rootCause: "Silt Blockage", landmark: "5th Main, Behind Kuvempunagar Park",
    severity: "high", priority: "urgent", status: "proof_uploaded", confirmations: 16,
    reportedBy: "Ramesh K.", reportedByMobile: "9000000008", reporterId: "seed_comm_8", reporterPhone: "9000000008",
    reportedAt: hoursAgo(28),
    description: "Storm drain silted causing street flooding during rain. 3 houses affected.",
    x: 390, y: 450, lat: 12.3045, lng: 76.6558,
    districtId: "mysuru", districtName: "Mysuru", wardId: "mys_03", wardNumber: "24", wardName: "Ward 24 • Kuvempunagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "De-silted 80m stretch of storm drain. Flow capacity restored. Recommend quarterly cleaning.",
    assignedTo: "Vikram S.", assignedToId: "MYS-WD24-JE",
    claimedExpenseInr: 14500,
    assignedWorkers: 3, approvalDate: daysFromNow(-1),
    proofSubmittedAt: hoursAgo(4),
    isMine: false,
  },
  // ─── Mock Shivamogga Issues ──────────────────────────────────────────────────
  {
    id: "9", ticketId: "#NGR-SHV-4102", category: "pothole",
    title: "Severe Road Cave-In on Nehru Nagar Main",
    rootCause: "Heavy Rain Erosion", landmark: "Near Nehru Nagar Circle, Ward 22",
    severity: "critical", priority: "critical_sla", status: "work_in_progress", confirmations: 9,
    reportedBy: "Ramesh K.", reportedByMobile: "9000000009", reporterId: "seed_comm_9", reporterPhone: "9000000009",
    reportedAt: hoursAgo(7),
    description: "Deep road depression near Nehru Nagar Circle slowing morning bus and two-wheeler traffic.",
    x: 340, y: 260, lat: 13.9284, lng: 75.5656,
    districtId: "shivamogga", districtName: "Shivamogga", wardId: "shv_04", wardNumber: "22", wardName: "Ward 22 • Nehru Nagar", ward: "Ward 22 • Nehru Nagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    assignedTo: "Suresh G.", assignedToId: "SHV-WD22-JE",
    deadline: daysFromNow(2), assignedAt: hoursAgo(5),
    workStartedAt: hoursAgo(3),
    isMine: false,
    history: [
      { at: hoursAgo(7), by: "Ramesh K.", role: "citizen", action: "Issue reported" },
      { at: hoursAgo(5), by: "Shivamogga Supervisor", role: "authority", action: "Assigned to Suresh G. — Priority: Critical SLA" },
    ],
  },
  {
    id: "10", ticketId: "#NGR-SHV-4118", category: "streetlight",
    title: "Nehru Nagar 4th Cross Streetlights Out",
    rootCause: "Cable Fault", landmark: "4th Cross, Nehru Nagar",
    severity: "high", priority: "urgent", status: "submitted", confirmations: 6,
    reportedBy: "Ramesh K.", reportedByMobile: "9000000010", reporterId: "seed_comm_10", reporterPhone: "9000000010",
    reportedAt: hoursAgo(2),
    description: "Four consecutive LED poles unlit since yesterday evening creating visibility hazard.",
    x: 290, y: 310, lat: 13.9273, lng: 75.5641,
    districtId: "shivamogga", districtName: "Shivamogga", wardName: "Ward 22 • Nehru Nagar", ward: "Ward 22 • Nehru Nagar",
    beforeImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    isMine: false,
  },
  {
    id: "11", ticketId: "#NGR-SHV-4085", category: "drainage",
    title: "Blocked Storm Drain Near Vinobanagar",
    rootCause: "Silt Blockage", landmark: "100ft Road, Vinobanagar",
    severity: "high", priority: "urgent", status: "assigned", confirmations: 12,
    reportedBy: "Anitha M.", reportedByMobile: "9000000011", reporterId: "seed_comm_11", reporterPhone: "9000000011",
    reportedAt: hoursAgo(14),
    description: "Stormwater culvert silted causing water stagnation along the pedestrian stretch.",
    x: 470, y: 210, lat: 13.9402, lng: 75.5754,
    districtId: "shivamogga", districtName: "Shivamogga", wardId: "shv_03", wardNumber: "15", wardName: "Ward 15 • Vinobanagar", ward: "Ward 15 • Vinobanagar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    assignedTo: "Kavitha N.", assignedToId: "SHV-WD15-JE",
    deadline: daysFromNow(3), assignedAt: hoursAgo(11),
    isMine: false,
  },
  {
    id: "12", ticketId: "#NGR-SHV-4051", category: "waste",
    title: "Sagar Road Market Waste Cleared",
    rootCause: "Collection Vehicle Skipped Route", landmark: "Sagar Road Market Junction",
    severity: "medium", priority: "normal", status: "resolved", confirmations: 10,
    reportedBy: "Manoj K.", reportedByMobile: "9000000012", reporterId: "seed_comm_12", reporterPhone: "9000000012",
    reportedAt: hoursAgo(52),
    description: "Overflowing roadside waste bin near Sagar Road bus stop.",
    x: 250, y: 380, lat: 13.9205, lng: 75.5608,
    districtId: "shivamogga", districtName: "Shivamogga", wardName: "Ward 7 • Sagar Road", ward: "Ward 7 • Sagar Road",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    fieldNotes: "Cleared waste and sanitized collection bay.",
    completionDate: daysFromNow(-1), resolvedAt: hoursAgo(16),
    citizenRating: 5,
    isMine: false,
  },
  // ─── Mock Bengaluru Urban Issues ─────────────────────────────────────────────
  {
    id: "13", ticketId: "#NGR-BLR-3101", category: "pothole",
    title: "Waterlogged Crater Near Jayanagar 4th Block Complex",
    rootCause: "Heavy Rain Erosion", landmark: "4th Block Shopping Complex, Jayanagar",
    severity: "high", priority: "urgent", status: "submitted", confirmations: 7,
    reportedBy: "Kavitha S.", reportedByMobile: "9000000013", reporterId: "seed_comm_13", reporterPhone: "9000000013",
    reportedAt: hoursAgo(4),
    description: "Deep crater collecting stormwater at the bus bay turn, forcing buses onto the median.",
    x: 410, y: 290, lat: 12.9299, lng: 77.5832,
    districtId: "bengaluru_urban", districtName: "Bengaluru Urban", wardId: "bng_03", wardNumber: "11",
    wardName: "Ward 11 • Jayanagar", ward: "Ward 11 • Jayanagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    isMine: false,
  },
  {
    id: "14", ticketId: "#NGR-BLR-3108", category: "drainage",
    title: "Blocked Stormwater Inlet on Koramangala 80ft Road",
    rootCause: "Silt Blockage", landmark: "Near Sony World Signal, Koramangala",
    severity: "critical", priority: "critical_sla", status: "submitted", confirmations: 10,
    reportedBy: "Darshan R.", reportedByMobile: "9000000014", reporterId: "seed_comm_14", reporterPhone: "9000000014",
    reportedAt: hoursAgo(2),
    description: "Stormwater grate choked with silt and plastic debris causing knee-deep pooling.",
    x: 520, y: 350, lat: 12.9352, lng: 77.6245,
    districtId: "bengaluru_urban", districtName: "Bengaluru Urban", wardId: "bng_10", wardNumber: "58",
    wardName: "Ward 58 • Koramangala", ward: "Ward 58 • Koramangala",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    isMine: false,
  },
  // ─── Mock Mangaluru (Dakshina Kannada), Hubballi-Dharwad & Belagavi Issues ──
  {
    id: "15", ticketId: "#NGR-MNG-2201", category: "drainage",
    title: "Mangaluru Hampankatta Drain Overflow",
    rootCause: "Silt Blockage", landmark: "Hampankatta Signal Circle",
    severity: "high", priority: "urgent", status: "resolved", confirmations: 14,
    reportedBy: "Shreya P.", reportedByMobile: "9000000015", reporterId: "seed_comm_15", reporterPhone: "9000000015",
    reportedAt: hoursAgo(40),
    description: "Pre-monsoon silt cleared along Hampankatta junction.",
    x: 380, y: 270, lat: 12.8698, lng: 74.8430,
    districtId: "dakshina_kannada", districtName: "Dakshina Kannada", wardId: "dk_02", wardNumber: "7",
    wardName: "Ward 7 • Attavar", ward: "Ward 7 • Attavar",
    beforeImage: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1558618047-f4f9b73e9d36?w=600&q=80",
    completionDate: daysFromNow(-1), resolvedAt: hoursAgo(12),
    citizenRating: 5,
    isMine: false,
  },
  {
    id: "16", ticketId: "#NGR-DWD-5104", category: "pothole",
    title: "Hubballi Vidyanagar Pothole Patching",
    rootCause: "Bitumen Wash-Off", landmark: "PB Road Near BVB Campus",
    severity: "medium", priority: "urgent", status: "proof_uploaded", confirmations: 8,
    reportedBy: "Praveen K.", reportedByMobile: "9000000016", reporterId: "seed_comm_16", reporterPhone: "9000000016",
    reportedAt: hoursAgo(30),
    description: "Two-lane patch near campus gate restored; awaiting District Authority verify.",
    x: 320, y: 250, lat: 15.3780, lng: 75.1180,
    districtId: "dharwad", districtName: "Dharwad", wardId: "dwd_05", wardNumber: "27",
    wardName: "Ward 27 • Vidyanagar", ward: "Ward 27 • Vidyanagar",
    beforeImage: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600&q=80",
    afterImage: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&q=80",
    fieldNotes: "Hot-mix asphalt rolled and opened for traffic.",
    proofSubmittedAt: hoursAgo(3),
    isMine: false,
  },
  {
    id: "17", ticketId: "#NGR-BLG-6109", category: "streetlight",
    title: "Belagavi Tilakwadi Feeder Pole Outage",
    rootCause: "Cable Fault", landmark: "Tilakwadi 1st Gate Cross",
    severity: "high", priority: "critical_sla", status: "submitted", confirmations: 6,
    reportedBy: "Sneha R.", reportedByMobile: "9000000017", reporterId: "seed_comm_17", reporterPhone: "9000000017",
    reportedAt: hoursAgo(20),
    description: "Feeder line tripped after windstorm near Tilakwadi gate.",
    x: 410, y: 240, lat: 15.8280, lng: 74.5050,
    districtId: "belagavi", districtName: "Belagavi", wardId: "blg_04", wardNumber: "23",
    wardName: "Ward 23 • Tilakwadi", ward: "Ward 23 • Tilakwadi",
    beforeImage: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
    deadline: daysFromNow(-1),
    isMine: false,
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
