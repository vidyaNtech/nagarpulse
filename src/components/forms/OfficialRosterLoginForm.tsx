"use client";
import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  BadgeCheck, Shield, ShieldCheck, Loader2, ArrowRight, ArrowLeft,
  Lock, AlertTriangle, CheckCircle2, RefreshCw, Smartphone, ChevronDown,
  ChevronUp, KeyRound, Building2,
} from "lucide-react";
import PasswordField from "@/components/PasswordField";
import SmsToast from "@/components/SmsToast";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import {
  OFFICIAL_ROSTER,
  OfficialRosterMember,
  getCustomDemoRosterPhones,
  maskMobile,
  sanitizeTenDigitMobile,
  saveDemoRosterPhone,
  verifyOfficialCredentials,
} from "@/lib/officialRoster";
import { requestOtpViaApi, verifyOtpViaApi } from "@/lib/smsClient";

interface Props {
  role: "authority" | "subordinate";
  lang: Language;
}

const MAX_FAILED_ATTEMPTS = 3;
const COOLDOWN_SECONDS = 30;

function SixBoxOtp({
  challengeKey,
  onVerifyCode,
  onVerified,
  onResend,
  countdown,
  verified,
  accent = "amber",
}: {
  challengeKey: string;
  onVerifyCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onVerified: () => void;
  onResend: () => void;
  countdown: number;
  verified: boolean;
  accent?: "amber" | "blue";
}) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [wrong, setWrong] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [checking, setChecking] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const prev = useRef(challengeKey);

  useEffect(() => {
    if (challengeKey !== prev.current) {
      prev.current = challengeKey;
      setDigits(["", "", "", "", "", ""]);
      setWrong(false);
      setErrMsg("");
      setTimeout(() => refs.current[0]?.focus(), 60);
    }
  }, [challengeKey]);

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const check = async (d: string[]) => {
    const v = d.join("");
    if (v.length < 6 || checking) return;
    setChecking(true);
    const res = await onVerifyCode(v);
    setChecking(false);
    if (res.ok) {
      setWrong(false);
      setErrMsg("");
      onVerified();
    } else {
      setWrong(true);
      setErrMsg(res.error ?? "Incorrect OTP code.");
      setTimeout(() => {
        setDigits(["", "", "", "", "", ""]);
        setWrong(false);
        refs.current[0]?.focus();
      }, 650);
    }
  };

  const onChange = (i: number, val: string) => {
    if (verified || checking) return;
    const d = val.replace(/\D/g, "").slice(-1);
    const n = [...digits];
    n[i] = d;
    setDigits(n);
    setWrong(false);
    setErrMsg("");
    if (d && i < 5) refs.current[i + 1]?.focus();
    if (d && i === 5) void check(n);
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      refs.current[i - 1]?.focus();
    }
  };

  const filledCls =
    accent === "amber"
      ? "border-amber-400 bg-amber-50 text-amber-800"
      : "border-blue-400 bg-blue-50 text-blue-800";
  const resendCls =
    accent === "amber"
      ? "text-amber-600 hover:text-amber-700"
      : "text-blue-600 hover:text-blue-700";

  if (verified) {
    return (
      <div
        className={`flex items-center gap-2 rounded-xl px-4 py-3 ${
          accent === "amber"
            ? "bg-amber-50 border border-amber-200"
            : "bg-emerald-50 border border-emerald-200"
        }`}
      >
        <CheckCircle2
          size={16}
          className={accent === "amber" ? "text-amber-600" : "text-emerald-600"}
        />
        <span
          className={`font-semibold text-sm ${
            accent === "amber" ? "text-amber-700" : "text-emerald-700"
          }`}
        >
          Official Mobile OTP Verified ✓
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <motion.div
        className="flex gap-2"
        animate={wrong ? { x: [-6, 6, -5, 5, -3, 3, 0] } : {}}
        transition={{ duration: 0.45 }}
      >
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={d}
            disabled={checking}
            onChange={(e) => onChange(i, e.target.value)}
            onKeyDown={(e) => onKey(i, e)}
            aria-label={`OTP digit ${i + 1}`}
            className={`flex-1 h-12 text-center text-lg font-black rounded-xl border-2 transition-all focus:outline-none ${
              wrong
                ? "border-red-400 bg-red-50 text-red-600"
                : d
                ? filledCls
                : "border-slate-200 bg-white text-slate-900 focus:border-slate-400"
            }`}
          />
        ))}
      </motion.div>
      {errMsg && (
        <p className="text-xs text-red-600 font-medium">{errMsg}</p>
      )}
      <div className="flex justify-end text-xs">
        {countdown > 0 ? (
          <span className="text-slate-400">
            Resend in <strong>{countdown}s</strong>
          </span>
        ) : (
          <button
            type="button"
            onClick={onResend}
            className={`flex items-center gap-1 font-semibold ${resendCls}`}
          >
            <RefreshCw size={11} /> Resend OTP
          </button>
        )}
      </div>
    </div>
  );
}

export default function OfficialRosterLoginForm({ role, lang }: Props) {
  const t = translations[lang];
  const router = useRouter();
  const { login } = useSession();

  const isAuthority = role === "authority";
  const accent = isAuthority ? "amber" : "blue";
  const rosterMembers = OFFICIAL_ROSTER.filter((m) => m.role === role);

  // Step 1: Identity & Password
  const [step, setStep] = useState<1 | 2>(1);
  const [empId, setEmpId] = useState("");
  const [password, setPassword] = useState("");
  const [verifiedOfficer, setVerifiedOfficer] = useState<OfficialRosterMember | null>(null);
  const [error, setError] = useState("");

  // Failed-attempt lockout (3 consecutive failures -> 30s cooldown)
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  // Step 2: Locked Official Mobile OTP
  const [challengeToken, setChallengeToken] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [otpSimulated, setOtpSimulated] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [otpVerified, setOtpVerified] = useState(false);
  const [smsToastKey, setSmsToastKey] = useState(0);
  const [showSmsToast, setShowSmsToast] = useState(false);

  // Submit & Demo roster drawer
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [customPhones, setCustomPhones] = useState<Record<string, string>>({});
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, string>>({});
  const [phoneErrors, setPhoneErrors] = useState<Record<string, string>>({});
  const [savedPhoneId, setSavedPhoneId] = useState<string | null>(null);

  const envDefaultPhone = sanitizeTenDigitMobile(process.env.NEXT_PUBLIC_DEMO_AUTHORITY_PHONE);

  useEffect(() => {
    const saved = getCustomDemoRosterPhones();
    setCustomPhones(saved);
    setPhoneDrafts(saved);
  }, []);

  const getDisplayMobile = (m: OfficialRosterMember) =>
    customPhones[m.empId.toUpperCase()] ?? envDefaultPhone ?? m.mobile;

  const handleSaveDemoPhone = (targetEmpId: string) => {
    const raw = phoneDrafts[targetEmpId] ?? "";
    const normalized = sanitizeTenDigitMobile(raw);
    if (!normalized) {
      setPhoneErrors((prev) => ({
        ...prev,
        [targetEmpId]: "Enter a valid 10-digit Indian mobile number.",
      }));
      return;
    }
    const updated = saveDemoRosterPhone(targetEmpId, normalized);
    setCustomPhones(updated);
    setPhoneDrafts((prev) => ({ ...prev, [targetEmpId]: normalized }));
    setPhoneErrors((prev) => ({ ...prev, [targetEmpId]: "" }));
    setSavedPhoneId(targetEmpId);
    if (verifiedOfficer && verifiedOfficer.empId === targetEmpId) {
      setVerifiedOfficer({ ...verifiedOfficer, mobile: normalized });
    }
    setTimeout(() => {
      setSavedPhoneId((curr) => (curr === targetEmpId ? null : curr));
    }, 3000);
  };

  const otpTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cooldownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (otpTimerRef.current) clearInterval(otpTimerRef.current);
      if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
    };
  }, []);

  const startOtpCountdown = () => {
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    setOtpCountdown(30);
    otpTimerRef.current = setInterval(() => {
      setOtpCountdown((prev) => {
        if (prev <= 1) {
          if (otpTimerRef.current) clearInterval(otpTimerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const triggerCooldown = () => {
    if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
    setCooldownSec(COOLDOWN_SECONDS);
    cooldownTimerRef.current = setInterval(() => {
      setCooldownSec((prev) => {
        if (prev <= 1) {
          if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
          setFailedAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const dispatchOtp = async (member: OfficialRosterMember) => {
    setSendingOtp(true);
    const res = await requestOtpViaApi(member.mobile, "authority_login");
    setSendingOtp(false);
    if (!res.ok || !res.challengeToken) {
      setError(res.error ?? "Failed to send OTP to registered official mobile.");
      return false;
    }
    setChallengeToken(res.challengeToken);
    setOtpSimulated(res.simulated);
    setDemoOtp(res.demoOtp ?? "");
    setOtpVerified(false);
    if (res.simulated && res.demoOtp) {
      setSmsToastKey((k) => k + 1);
      setShowSmsToast(true);
    } else {
      setShowSmsToast(false);
    }
    startOtpCountdown();
    setVerifiedOfficer(member);
    return true;
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (cooldownSec > 0) {
      setError(`Security cooldown active. Please wait ${cooldownSec}s before retrying.`);
      return;
    }
    if (!empId.trim()) {
      setError("Enter your Official Employee / Badge ID.");
      return;
    }
    if (!password) {
      setError("Enter your official password.");
      return;
    }

    const result = verifyOfficialCredentials(empId, password, role);
    if (!result.ok) {
      const nextFails = failedAttempts + 1;
      if (nextFails >= MAX_FAILED_ATTEMPTS) {
        setFailedAttempts(nextFails);
        triggerCooldown();
        setError(
          `3 consecutive failed attempts. Account verification locked for ${COOLDOWN_SECONDS} seconds.`,
        );
      } else {
        setFailedAttempts(nextFails);
        const remaining = MAX_FAILED_ATTEMPTS - nextFails;
        setError(`${result.message} (${remaining} attempt${remaining === 1 ? "" : "s"} left before 30s cooldown)`);
      }
      return;
    }

    setFailedAttempts(0);
    const sent = await dispatchOtp(result.member);
    if (sent) {
      setStep(2);
    }
  };

  const handleCompleteLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!verifiedOfficer) {
      setStep(1);
      return;
    }
    if (!otpVerified) {
      setError("Please verify the 6-digit OTP sent to your locked official mobile.");
      return;
    }

    setLoading(true);
    await new Promise((r) => setTimeout(r, 700));
    setLoading(false);

    login({
      name: verifiedOfficer.name,
      mobile: verifiedOfficer.mobile,
      wardName: verifiedOfficer.wardName,
      wardId: verifiedOfficer.wardId,
      districtName: verifiedOfficer.districtName,
      districtId: verifiedOfficer.districtId,
      assignedWards: verifiedOfficer.assignedWards,
      jurisdictionLocked: true,
      initials: verifiedOfficer.initials,
      role,
      empId: verifiedOfficer.empId,
      designation: verifiedOfficer.designation,
      department: verifiedOfficer.department,
      email: verifiedOfficer.email,
    });

    setSuccess(true);
    setTimeout(() => router.push("/dashboard"), 750);
  };

  const handleFillDemo = (member: OfficialRosterMember) => {
    if (cooldownSec > 0) return;
    setStep(1);
    setVerifiedOfficer(null);
    setOtpVerified(false);
    setShowSmsToast(false);
    setEmpId(member.empId);
    setPassword(member.password);
    setError("");
  };

  const resetToStep1 = () => {
    setStep(1);
    setVerifiedOfficer(null);
    setChallengeToken("");
    setDemoOtp("");
    setOtpVerified(false);
    setShowSmsToast(false);
    setError("");
  };

  return (
    <div className="space-y-4">
      {/* Simulated SMS Gateway Toast (only in simulated/offline mode) */}
      {showSmsToast && verifiedOfficer && otpSimulated && demoOtp && (
        <SmsToast
          key={smsToastKey}
          mobile={maskMobile(verifiedOfficer.mobile)}
          otp={demoOtp}
          onDismiss={() => setShowSmsToast(false)}
          lang={lang}
        />
      )}

      {/* Official Municipal Roster Only Badge (No open self-signup) */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 border ${
          isAuthority
            ? "bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300"
            : "bg-gradient-to-r from-blue-50 to-slate-50 border-blue-200"
        }`}
      >
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
            isAuthority ? "bg-amber-100" : "bg-blue-100"
          }`}
        >
          <ShieldCheck
            size={15}
            className={isAuthority ? "text-amber-700" : "text-blue-700"}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-xs font-extrabold uppercase tracking-wide ${
                isAuthority ? "text-amber-900" : "text-blue-900"
              }`}
            >
              Official Municipal Roster Only
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isAuthority
                  ? "bg-amber-200/70 text-amber-900"
                  : "bg-blue-200/70 text-blue-900"
              }`}
            >
              3FA Protected
            </span>
          </div>
          <p
            className={`text-xs mt-0.5 leading-snug ${
              isAuthority ? "text-amber-700" : "text-blue-700"
            }`}
          >
            Accounts are pre-provisioned by the Municipal Administration. Public self-registration is disabled.
          </p>
        </div>
      </motion.div>

      {/* 2-Step 3FA Indicator */}
      <div className="flex items-center gap-2 text-xs">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold ${
            step === 1
              ? isAuthority
                ? "bg-amber-600 text-white"
                : "bg-slate-900 text-white"
              : "bg-emerald-100 text-emerald-700"
          }`}
        >
          <span>{step === 1 ? "1" : "✓"}</span>
          <span>ID &amp; Password</span>
        </div>
        <div className={`flex-1 h-0.5 ${step === 2 ? "bg-emerald-400" : "bg-slate-200"}`} />
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold ${
            step === 2
              ? isAuthority
                ? "bg-amber-600 text-white"
                : "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-400"
          }`}
        >
          <span>2</span>
          <span>Locked Mobile OTP</span>
        </div>
      </div>

      {step === 1 ? (
        <form onSubmit={handleStep1Submit} className="space-y-4">
          {/* Official Employee / Badge ID */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Official Employee / Badge ID
            </label>
            <div className="relative">
              <BadgeCheck
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={empId}
                disabled={cooldownSec > 0}
                onChange={(e) => {
                  setEmpId(e.target.value.toUpperCase().replace(/\s+/g, ""));
                  setError("");
                }}
                placeholder={isAuthority ? "e.g., MCC-AUTH-024" : "e.g., MCC-SUB-104"}
                className={`w-full pl-10 pr-4 py-3 bg-white border rounded-xl text-sm font-mono uppercase placeholder-slate-400 focus:outline-none focus:ring-2 transition-all disabled:bg-slate-100 disabled:text-slate-400 ${
                  isAuthority
                    ? "border-slate-200 focus:ring-amber-500 focus:border-amber-400"
                    : "border-slate-200 focus:ring-blue-500 focus:border-blue-400"
                }`}
              />
            </div>
          </div>

          <PasswordField
            value={password}
            onChange={(v) => {
              setPassword(v);
              setError("");
            }}
            label={t.password}
            lang={lang}
            id={`${role}-pw`}
          />

          {/* Cooldown banner */}
          <AnimatePresence>
            {cooldownSec > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2.5 bg-red-50 border-2 border-red-300 rounded-xl px-3.5 py-3"
              >
                <Lock size={15} className="text-red-600 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-xs font-bold text-red-800">
                    Security Cooldown Active ({cooldownSec}s)
                  </p>
                  <p className="text-xs text-red-600">
                    Too many invalid attempts. Verification temporarily paused.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5"
              >
                <AlertTriangle size={13} className="text-red-500 flex-shrink-0" />
                <p className="text-xs text-red-700 font-medium">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={cooldownSec > 0 || sendingOtp}
            className="w-full flex items-center justify-center gap-2 py-3.5 text-white rounded-xl font-bold text-sm transition-all shadow-md hover:opacity-90 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
            style={
              isAuthority
                ? {
                    background: "linear-gradient(135deg,#d97706,#b45309)",
                    boxShadow: "0 4px 14px rgba(217,119,6,0.3)",
                  }
                : { background: "linear-gradient(135deg,#1e293b,#0f172a)" }
            }
          >
            {cooldownSec > 0 ? (
              <>
                <Lock size={15} /> Locked ({cooldownSec}s)
              </>
            ) : sendingOtp ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Dispatching Official OTP…
              </>
            ) : (
              <>
                Verify ID &amp; Send Official OTP <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      ) : (
        verifiedOfficer && (
          <form onSubmit={handleCompleteLogin} className="space-y-4">
            {/* Verified Officer Identity Preview + Locked Pre-Registered Mobile */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
                    Step 1 Verified · Roster Match
                  </p>
                  <p className="text-sm font-extrabold mt-0.5">{verifiedOfficer.name}</p>
                  <p className="text-xs text-slate-300">
                    {verifiedOfficer.designation} · {verifiedOfficer.empId}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-amber-300 border border-white/15">
                  🔒 Jurisdiction Bound
                </span>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-300 gap-2 flex-wrap">
                <span className="flex items-center gap-1">
                  <Building2 size={12} className="text-slate-400" />
                  {verifiedOfficer.wardName}
                </span>
                <span className="flex items-center gap-1 font-mono bg-white/10 px-2 py-0.5 rounded-md text-emerald-300">
                  <Smartphone size={11} />
                  {maskMobile(verifiedOfficer.mobile)} (Locked)
                </span>
              </div>
            </div>

            {/* Locked Official Mobile OTP */}
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-3">
              {otpSimulated && demoOtp ? (
                <div className="flex items-center justify-between bg-[#0F172A] rounded-lg px-3 py-2.5">
                  <div>
                    <p className="text-[10px] text-white/45 uppercase tracking-widest mb-0.5">
                      Simulated Official OTP (Offline Mode)
                    </p>
                    <p className="text-2xl font-black tracking-[0.3em] text-amber-400 font-mono tabular-nums select-all">
                      {demoOtp}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-white/40">Locked Mobile</p>
                    <p className="text-xs font-mono font-bold text-emerald-300">
                      +91 {maskMobile(verifiedOfficer.mobile)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-[#0F172A] rounded-lg px-3 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] text-emerald-300 uppercase tracking-widest font-bold">
                      Real SMS Dispatched via TextBee
                    </p>
                    <p className="text-xs text-white/85 mt-0.5">
                      Enter the 6-digit OTP sent to your official phone.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-emerald-300 flex-shrink-0">
                    +91 {maskMobile(verifiedOfficer.mobile)}
                  </span>
                </div>
              )}

              <SixBoxOtp
                challengeKey={challengeToken}
                onVerifyCode={(code) =>
                  verifyOtpViaApi(verifiedOfficer.mobile, code, challengeToken)
                }
                onVerified={() => {
                  setOtpVerified(true);
                  setError("");
                }}
                onResend={() => void dispatchOtp(verifiedOfficer)}
                countdown={otpCountdown}
                verified={otpVerified}
                accent={accent}
              />
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5"
                >
                  <AlertTriangle size={13} className="text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-700 font-medium">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetToStep1}
                className="flex items-center justify-center gap-1.5 px-3.5 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                <ArrowLeft size={14} /> Back
              </button>
              <button
                type="submit"
                disabled={loading || success || !otpVerified}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 text-white rounded-xl font-bold text-sm transition-all shadow-md hover:opacity-90 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                style={
                  isAuthority
                    ? {
                        background: "linear-gradient(135deg,#d97706,#b45309)",
                        boxShadow: "0 4px 14px rgba(217,119,6,0.3)",
                      }
                    : { background: "linear-gradient(135deg,#1e293b,#0f172a)" }
                }
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> {t.signingIn}
                  </>
                ) : (
                  <>
                    <Shield size={15} /> Complete Official Sign-In <ArrowRight size={15} />
                  </>
                )}
              </button>
            </div>
          </form>
        )
      )}

      {/* Collapsible Evaluator / Demo Quick-Access Roster Card */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setRosterOpen((o) => !o)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 text-left bg-slate-50 hover:bg-slate-100 transition-colors"
        >
          <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <KeyRound size={13} className={isAuthority ? "text-amber-600" : "text-blue-600"} />
            Verified Demo Roster (For Testing)
          </span>
          {rosterOpen ? (
            <ChevronUp size={14} className="text-slate-400" />
          ) : (
            <ChevronDown size={14} className="text-slate-400" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {rosterOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-slate-200"
            >
              <div className="p-3 space-y-2.5 max-h-80 overflow-y-auto">
                {envDefaultPhone && (
                  <p className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-2.5 py-1.5 font-medium">
                    Using <code className="font-mono">NEXT_PUBLIC_DEMO_AUTHORITY_PHONE</code> (+91 {maskMobile(envDefaultPhone)}) as default unless overridden below.
                  </p>
                )}
                {rosterMembers.map((m) => {
                  const activeMobile = getDisplayMobile(m);
                  const isCustom = Boolean(customPhones[m.empId.toUpperCase()]);
                  const draftVal = phoneDrafts[m.empId] ?? (isCustom ? activeMobile : "");
                  const phoneErr = phoneErrors[m.empId];
                  const isSaved = savedPhoneId === m.empId;

                  return (
                    <div
                      key={m.empId}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 font-mono">
                            {m.empId}
                          </p>
                          <p className="text-xs font-semibold text-slate-700 truncate">
                            {m.name} · {m.designation}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={cooldownSec > 0}
                          onClick={() => handleFillDemo(m)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold text-white transition-colors flex-shrink-0 disabled:opacity-40 ${
                            isAuthority
                              ? "bg-amber-600 hover:bg-amber-700"
                              : "bg-slate-800 hover:bg-slate-900"
                          }`}
                        >
                          Fill Credentials
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>📍 {m.wardName}</span>
                        <span>🏢 {m.department}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono">
                        <span>
                          Mobile: +91 {maskMobile(activeMobile)}
                          {isCustom && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-sans font-bold text-[10px]">
                              Test Override
                            </span>
                          )}
                        </span>
                        <span>Pass: {m.password}</span>
                      </div>

                      {/* Inline Update Test Mobile for live TextBee OTP testing */}
                      <div className="pt-1.5 border-t border-slate-200/80 space-y-1">
                        <label
                          htmlFor={`demo-phone-${m.empId}`}
                          className="block text-[10px] font-bold uppercase tracking-wider text-slate-500"
                        >
                          Update Test Mobile (Receives Real OTP)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-1.5 rounded-lg bg-slate-200/70 text-[11px] font-mono font-bold text-slate-600">
                            +91
                          </span>
                          <input
                            id={`demo-phone-${m.empId}`}
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={draftVal}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10);
                              setPhoneDrafts((prev) => ({ ...prev, [m.empId]: cleaned }));
                              if (phoneErr) {
                                setPhoneErrors((prev) => ({ ...prev, [m.empId]: "" }));
                              }
                            }}
                            placeholder="10-digit mobile"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveDemoPhone(m.empId)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold transition-colors flex-shrink-0"
                          >
                            Save
                          </button>
                        </div>
                        {phoneErr && (
                          <p className="text-[11px] text-red-600 font-medium">{phoneErr}</p>
                        )}
                        {isSaved && (
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            ✓ Saved! OTP for {m.empId} will send to +91 {maskMobile(activeMobile)}.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Success flash before navigation */}
      {success && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[900] flex items-center justify-center bg-white/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex flex-col items-center gap-3"
          >
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center ${
                isAuthority ? "bg-amber-100" : "bg-emerald-100"
              }`}
            >
              <CheckCircle2
                size={44}
                className={isAuthority ? "text-amber-600" : "text-emerald-600"}
              />
            </div>
            <p className="text-sm font-bold text-slate-800">
              3FA Verified — opening {isAuthority ? "authority" : "field officer"} console…
            </p>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
