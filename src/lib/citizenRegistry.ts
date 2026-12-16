import { normalizePhone10 } from "./civicScore";

/**
 * citizenRegistry.ts
 * Persistent citizen account store backed by localStorage.
 * Runs only on the client — guards every access with typeof window checks.
 */

export interface CitizenAccount {
  mobile: string;         // primary identifier (10-digit, no +91)
  name: string;
  password: string;       // stored as plaintext for demo (hash in production)
  address: string;        // permanent address
  wardId: string;
  wardName: string;
  districtId: string;
  districtName: string;
  lat: number;
  lng: number;
  initials: string;
  registeredAt: string;   // ISO timestamp
  trustScore: number;     // 0-100
}

const KEY = "nagarPulse_citizenRegistry_v1";

/** Pre-seeded demo account — always present */
export const DEMO_CITIZEN: CitizenAccount = {
  mobile:       "8618130718",
  name:         "Ramesh Kumar",
  password:     "Demo@1234",
  address:      "12/3, 8th Cross, Kuvempunagar, Mysuru",
  wardId:       "mys_03",
  wardName:     "Ward 24 • Kuvempunagar",
  districtId:   "mysuru",
  districtName: "Mysuru",
  lat:          12.3098,
  lng:          76.6553,
  initials:     "RK",
  registeredAt: new Date(Date.now() - 14 * 86_400_000).toISOString(),
  trustScore:   0,
};

function load(): CitizenAccount[] {
  if (typeof window === "undefined") return [DEMO_CITIZEN];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [DEMO_CITIZEN];
    const parsed: CitizenAccount[] = JSON.parse(raw);
    // Ensure demo account is always present
    const hasDemo = parsed.some((a) => a.mobile === DEMO_CITIZEN.mobile);
    return hasDemo ? parsed : [DEMO_CITIZEN, ...parsed];
  } catch {
    return [DEMO_CITIZEN];
  }
}

function save(accounts: CitizenAccount[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(accounts));
}

/** Find an account by mobile number */
export function findByMobile(mobile: string): CitizenAccount | null {
  const norm = normalizePhone10(mobile);
  if (!norm) return null;
  return load().find((a) => normalizePhone10(a.mobile) === norm) ?? null;
}

/** Validate credentials — returns account on success or null */
export function authenticate(mobile: string, password: string): CitizenAccount | null {
  const acc = findByMobile(mobile);
  if (!acc) return null;
  if (acc.password !== password) return null;
  return { ...acc, mobile: normalizePhone10(acc.mobile) || acc.mobile };
}

/** Register a new account — throws if mobile already taken */
export function register(account: CitizenAccount): CitizenAccount {
  const normMobile = normalizePhone10(account.mobile) || account.mobile.trim();
  const accounts = load();
  if (accounts.some((a) => normalizePhone10(a.mobile) === normMobile)) {
    throw new Error("An account with this mobile number already exists.");
  }
  const withDefaults: CitizenAccount = {
    ...account,
    mobile: normMobile,
    trustScore: 0,
    registeredAt: new Date().toISOString(),
  };
  save([...accounts, withDefaults]);
  return withDefaults;
}

/** Updates a registered citizen's password in place while preserving mobile, profile & existing reports/points. */
export function resetPassword(mobile: string, newPassword: string): CitizenAccount {
  const normMobile = normalizePhone10(mobile);
  if (normMobile.length !== 10) {
    throw new Error("Enter a valid 10-digit registered mobile number.");
  }
  if (newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  const accounts = load();
  const idx = accounts.findIndex((a) => normalizePhone10(a.mobile) === normMobile);
  if (idx === -1) {
    throw new Error("No citizen account found for this mobile number.");
  }
  const updatedAccount: CitizenAccount = {
    ...accounts[idx],
    mobile: normMobile,
    password: newPassword,
  };
  const next = accounts.map((a, i) => (i === idx ? updatedAccount : a));
  save(next);
  return updatedAccount;
}

/** Update trust score delta (clamped 0-100) */
export function updateTrustScore(mobile: string, delta: number): void {
  const accounts = load();
  const updated = accounts.map((a) =>
    a.mobile === mobile
      ? { ...a, trustScore: Math.min(100, Math.max(0, a.trustScore + delta)) }
      : a
  );
  save(updated);
}

/** Get trust tier label from score */
export function getTrustTier(score: number): { tier: string; color: string; bg: string } {
  if (score >= 80) return { tier: "Civic Champion",   color: "#7c3aed", bg: "#ede9fe" };
  if (score >= 55) return { tier: "Trusted Watchdog", color: "#0369a1", bg: "#e0f2fe" };
  if (score >= 30) return { tier: "Verified Citizen", color: "#059669", bg: "#d1fae5" };
  return             { tier: "New Citizen",        color: "#64748b", bg: "#f1f5f9" };
}
