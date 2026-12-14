import { Role } from "./types";
import { KARNATAKA_DISTRICTS } from "./karnatakaData";

/** Exclusively authorized real Indian mobile numbers used across NagarPulse */
export const REAL_TEST_PHONES = [
  "7337760591",
  "8431336530",
  "8431344179",
  "8618130718",
] as const;

export interface OfficialRosterMember {
  empId: string;
  role: Extract<Role, "authority" | "subordinate">;
  name: string;
  initials: string;
  designation: string;
  department: string;
  districtId: string;
  districtName: string;
  wardId: string;
  wardName: string;
  assignedWards: string[];
  mobile: string;      // Pre-registered official mobile (never editable at login)
  password: string;
  email?: string;
}

const FEATURED_DISTRICT_AUTHORITIES: OfficialRosterMember[] = [
  {
    empId: "MYS-AUTH-001",
    role: "authority",
    name: "Ananya Rao",
    initials: "AR",
    designation: "District Municipal Commissioner",
    department: "District Civic Administration (All Wards)",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_03",
    wardName: "Mysuru District • All 8 Wards",
    assignedWards: (KARNATAKA_DISTRICTS.find((d) => d.id === "mysuru")?.wards ?? []).map((w) => w.name),
    mobile: REAL_TEST_PHONES[0],
    password: "Auth@2024!",
    email: "commissioner@mysuru.gov.in",
  },
  {
    empId: "BLR-AUTH-001",
    role: "authority",
    name: "Siddharth Gowda",
    initials: "SG",
    designation: "District Chief Commissioner",
    department: "Bengaluru Urban Civic Governance",
    districtId: "bengaluru_urban",
    districtName: "Bengaluru Urban",
    wardId: "bng_03",
    wardName: "Bengaluru Urban District • All 10 Wards",
    assignedWards: (KARNATAKA_DISTRICTS.find((d) => d.id === "bengaluru_urban")?.wards ?? []).map((w) => w.name),
    mobile: REAL_TEST_PHONES[1],
    password: "Zone@2024!",
    email: "commissioner@bbmp.gov.in",
  },
  {
    empId: "SHV-AUTH-001",
    role: "authority",
    name: "Rajeshwari Kulkarni",
    initials: "RK",
    designation: "District Urban Commissioner",
    department: "Shivamogga Municipal Administration",
    districtId: "shivamogga",
    districtName: "Shivamogga",
    wardId: "shv_04",
    wardName: "Shivamogga District • All 4 Wards",
    assignedWards: (KARNATAKA_DISTRICTS.find((d) => d.id === "shivamogga")?.wards ?? []).map((w) => w.name),
    mobile: REAL_TEST_PHONES[2],
    password: "Exec@2024!",
    email: "commissioner@shivamogga.gov.in",
  },
];

const EXTRA_DISTRICT_AUTHORITIES: OfficialRosterMember[] = KARNATAKA_DISTRICTS.filter(
  (d) => !["mysuru", "bengaluru_urban", "shivamogga"].includes(d.id),
).map((dist, idx) => {
  const code = dist.id.slice(0, 3).toUpperCase();
  const officerNames = [
    "Prakash Hegde", "Nandini Shetty", "Mahesh Patil", "Deepa Desai",
    "Harish Naik", "Kavya Urs", "Srinivas Bhat", "Lakshmi Nadig",
  ];
  const name = officerNames[idx % officerNames.length];
  const initials = name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return {
    empId: `${code}-AUTH-001`,
    role: "authority",
    name,
    initials,
    designation: "District Municipal Authority",
    department: `${dist.name} District Governance`,
    districtId: dist.id,
    districtName: dist.name,
    wardId: dist.wards[0]?.id ?? "",
    wardName: `${dist.name} District • All ${dist.wards.length} Wards`,
    assignedWards: dist.wards.map((w) => w.name),
    mobile: REAL_TEST_PHONES[(idx + 3) % REAL_TEST_PHONES.length],
    password: "Auth@2024!",
    email: `commissioner@${dist.id}.gov.in`,
  };
});

export const OFFICIAL_ROSTER: OfficialRosterMember[] = [
  ...FEATURED_DISTRICT_AUTHORITIES,
  ...EXTRA_DISTRICT_AUTHORITIES,
];

export function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  if (digits.length < 4) return "XXXXXX";
  return `XXXXXX${digits.slice(-4)}`;
}

export const DEMO_ROSTER_PHONES_KEY = "nagarpulse_demo_roster_phones_v1";

/** Normalizes a phone string into a 10-digit Indian mobile number, or returns null if invalid. */
export function sanitizeTenDigitMobile(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return /^\d{10}$/.test(digits) ? digits : null;
}

/** Reads saved demo official phone overrides from localStorage. */
export function getCustomDemoRosterPhones(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DEMO_ROSTER_PHONES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") {
        const norm = sanitizeTenDigitMobile(v);
        if (norm) clean[k.trim().toUpperCase()] = norm;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

/** Persists a custom 10-digit test mobile number for a demo roster Employee ID. */
export function saveDemoRosterPhone(empId: string, mobile: string): Record<string, string> {
  const norm = sanitizeTenDigitMobile(mobile);
  const current = getCustomDemoRosterPhones();
  const key = empId.trim().toUpperCase();
  if (!norm) return current;
  const next = { ...current, [key]: norm };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DEMO_ROSTER_PHONES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

/** Resolves effective mobile: localStorage override > NEXT_PUBLIC_DEMO_AUTHORITY_PHONE > roster default. */
export function getEffectiveOfficialMobile(
  member: Pick<OfficialRosterMember, "empId" | "role" | "mobile">,
): string {
  const custom = getCustomDemoRosterPhones()[member.empId.toUpperCase()];
  if (custom) return custom;
  const envDefault = sanitizeTenDigitMobile(process.env.NEXT_PUBLIC_DEMO_AUTHORITY_PHONE);
  if (envDefault) return envDefault;
  return member.mobile;
}

export function findOfficialById(
  empId: string,
  role: Extract<Role, "authority" | "subordinate">,
): OfficialRosterMember | undefined {
  const normalized = empId.trim().toUpperCase();
  const found = OFFICIAL_ROSTER.find((m) => m.role === role && m.empId.toUpperCase() === normalized);
  if (!found) return undefined;
  return { ...found, mobile: getEffectiveOfficialMobile(found) };
}

export function verifyOfficialCredentials(
  empId: string,
  password: string,
  role: Extract<Role, "authority" | "subordinate">,
):
  | { ok: true; member: OfficialRosterMember }
  | { ok: false; reason: "not_found" | "wrong_password"; message: string } {
  const member = findOfficialById(empId, role);
  if (!member) {
    return {
      ok: false,
      reason: "not_found",
      message: "Unrecognized Employee ID — not registered in the Official Municipal Roster.",
    };
  }
  if (member.password !== password) {
    return {
      ok: false,
      reason: "wrong_password",
      message: `Incorrect password for ${member.empId}. Access denied.`,
    };
  }
  return { ok: true, member };
}
