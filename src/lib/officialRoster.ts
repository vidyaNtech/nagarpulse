import { Role } from "./types";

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

export const OFFICIAL_ROSTER: OfficialRosterMember[] = [
  // ── Authority Officers ───────────────────────────────────────────────────────
  {
    empId: "MCC-AUTH-024",
    role: "authority",
    name: "Ananya Rao",
    initials: "AR",
    designation: "Ward Commissioner",
    department: "Municipal Administration & Ward Governance",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_03",
    wardName: "Ward 24 • Kuvempunagar",
    assignedWards: ["Ward 24 • Kuvempunagar"],
    mobile: "9845128910",
    password: "Auth@2024!",
    email: "commissioner.w24@mysuru.gov.in",
  },
  {
    empId: "MCC-AUTH-018",
    role: "authority",
    name: "Rajeshwari Kulkarni",
    initials: "RK",
    designation: "Executive Engineer",
    department: "Roads & Stormwater Infrastructure",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_02",
    wardName: "Ward 10 • Bogadi",
    assignedWards: ["Ward 10 • Bogadi", "Ward 24 • Kuvempunagar"],
    mobile: "9900454321",
    password: "Exec@2024!",
    email: "ee.roads@mysuru.gov.in",
  },
  {
    empId: "BBMP-AUTH-011",
    role: "authority",
    name: "Siddharth Gowda",
    initials: "SG",
    designation: "Zonal Joint Commissioner",
    department: "Urban Civic Operations",
    districtId: "bengaluru_urban",
    districtName: "Bengaluru Urban",
    wardId: "bng_03",
    wardName: "Ward 11 • Jayanagar",
    assignedWards: ["Ward 11 • Jayanagar"],
    mobile: "9740117788",
    password: "Zone@2024!",
    email: "jcomm.south@bbmp.gov.in",
  },

  // ── Subordinate Field Officers ───────────────────────────────────────────────
  {
    empId: "MCC-SUB-104",
    role: "subordinate",
    name: "Vikram S.",
    initials: "VS",
    designation: "Junior Field Engineer",
    department: "Ward 24 Civil & Drainage Maintenance",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_03",
    wardName: "Ward 24 • Kuvempunagar",
    assignedWards: ["Ward 24 • Kuvempunagar"],
    mobile: "9880112244",
    password: "Field@2024!",
  },
  {
    empId: "MUN-JE-1042",
    role: "subordinate",
    name: "Vikram S.",
    initials: "VS",
    designation: "Junior Field Engineer",
    department: "Ward 24 Civil & Drainage Maintenance",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_03",
    wardName: "Ward 24 • Kuvempunagar",
    assignedWards: ["Ward 24 • Kuvempunagar"],
    mobile: "9880112244",
    password: "Field@2024!",
  },
  {
    empId: "MUN-JE-2031",
    role: "subordinate",
    name: "Meena R.",
    initials: "MR",
    designation: "Assistant Field Engineer",
    department: "Streetlight & Electrical Operations",
    districtId: "mysuru",
    districtName: "Mysuru",
    wardId: "mys_03",
    wardName: "Ward 24 • Kuvempunagar",
    assignedWards: ["Ward 24 • Kuvempunagar"],
    mobile: "9844776655",
    password: "Light@2024!",
  },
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
