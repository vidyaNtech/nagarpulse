"use client";
import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone, User, ArrowRight, Loader2, LogIn, UserPlus,
  ChevronRight, AlertTriangle, CheckCircle2, Zap, MapPin,
  RefreshCw, Eye, EyeOff,
} from "lucide-react";
import WardDetector from "@/components/WardDetector";
import PasswordField from "@/components/PasswordField";
import SmsToast from "@/components/SmsToast";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { maskMobile } from "@/lib/officialRoster";
import { requestOtpViaApi, verifyOtpViaApi } from "@/lib/smsClient";
import {
  authenticate, register, findByMobile, DEMO_CITIZEN, CitizenAccount,
} from "@/lib/citizenRegistry";

interface Props { lang: Language }

/** Self-contained 6-box OTP verified against server challenge */
function SixBoxOtp({
  challengeKey,
  onVerifyCode,
  onVerified,
  onResend,
  countdown,
  verified,
}: {
  challengeKey: string;
  onVerifyCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onVerified: () => void;
  onResend: () => void;
  countdown: number;
  verified: boolean;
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
  useEffect(() => { refs.current[0]?.focus(); }, []);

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
      }, 700);
    }
  };
  const onChange = (i: number, val: string) => {
    if (verified || checking) return;
    const d = val.replace(/\D/g, "").slice(-1);
    const n = [...digits]; n[i] = d; setDigits(n); setWrong(false); setErrMsg("");
    if (d && i < 5) refs.current[i + 1]?.focus();
    if (d && i === 5) void check(n);
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  if (verified) return (
    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
      <CheckCircle2 size={16} className="text-emerald-600" />
      <span className="text-emerald-700 font-semibold text-sm">Mobile Verified ✓</span>
    </div>
  );
  return (
    <div className="space-y-2">
      <motion.div className="flex gap-2"
        animate={wrong ? { x: [-6, 6, -5, 5, -3, 3, 0] } : {}} transition={{ duration: 0.5 }}>
        {digits.map((d, i) => (
          <input key={i} ref={el => { refs.current[i] = el; }} type="text" inputMode="numeric"
            maxLength={1} value={d} disabled={checking}
            onChange={e => onChange(i, e.target.value)} onKeyDown={e => onKey(i, e)}
            className={`flex-1 h-12 text-center text-lg font-black rounded-xl border-2 transition-all focus:outline-none ${
              wrong ? "border-red-400 bg-red-50 text-red-600"
              : d ? "border-emerald-400 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-white text-slate-900 focus:border-slate-400"
            }`} />
        ))}
      </motion.div>
      {errMsg && <p className="text-xs text-red-600 font-medium">{errMsg}</p>}
      <div className="flex justify-end text-xs">
        {countdown > 0
          ? <span className="text-slate-400">Resend in <strong>{countdown}s</strong></span>
          : <button type="button" onClick={onResend} className="flex items-center gap-1 text-emerald-600 font-semibold hover:text-emerald-700"><RefreshCw size={11} /> Resend</button>}
      </div>
    </div>
  );
}

export default function CitizenForm({ lang }: Props) {
  const t = translations[lang];
  const router = useRouter();
  const { login } = useSession();

  const [mode, setMode] = useState<"login" | "register">("login");

  // ── Login state ──────────────────────────────────────────────────────────
  const [loginMobile,      setLoginMobile]      = useState("");
  const [loginPassword,    setLoginPassword]    = useState("");
  const [loginChallenge,   setLoginChallenge]   = useState("");
  const [loginDemoOtp,     setLoginDemoOtp]     = useState("");
  const [loginSimulated,   setLoginSimulated]   = useState(false);
  const [loginSendingOtp,  setLoginSendingOtp]  = useState(false);
  const [loginOtpSent,     setLoginOtpSent]     = useState(false);
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);
  const [loginOtpCountdown, setLoginOtpCountdown] = useState(0);
  const [loginError,       setLoginError]       = useState("");
  const [loginLoading,     setLoginLoading]     = useState(false);
  const [loginSuccess,     setLoginSuccess]     = useState(false);
  const [showLoginPw,      setShowLoginPw]      = useState(false);
  const [toastOtp,         setToastOtp]         = useState<{ mobile: string; otp: string; key: number } | null>(null);

  // ── Register state ───────────────────────────────────────────────────────
  const [regName,         setRegName]         = useState("");
  const [regMobile,       setRegMobile]       = useState("");
  const [regPassword,     setRegPassword]     = useState("");
  const [regConfirm,      setRegConfirm]      = useState("");
  const [regAddress,      setRegAddress]      = useState("");
  const [regChallenge,    setRegChallenge]    = useState("");
  const [regDemoOtp,      setRegDemoOtp]      = useState("");
  const [regSimulated,    setRegSimulated]    = useState(false);
  const [regSendingOtp,   setRegSendingOtp]   = useState(false);
  const [regOtpCountdown, setRegOtpCountdown] = useState(0);
  const [regOtpSent,      setRegOtpSent]      = useState(false);
  const [regOtpVerified,  setRegOtpVerified]  = useState(false);
  const [regDistrictId,   setRegDistrictId]   = useState("");
  const [regDistrictName, setRegDistrictName] = useState("");
  const [regWardId,       setRegWardId]       = useState("");
  const [regWardName,     setRegWardName]      = useState("");
  const [regLat,          setRegLat]          = useState(12.3098);
  const [regLng,          setRegLng]          = useState(76.6553);
  const [regError,        setRegError]        = useState("");
  const [regLoading,      setRegLoading]      = useState(false);
  const [regSuccess,      setRegSuccess]      = useState(false);

  const startCountdown = (setter: React.Dispatch<React.SetStateAction<number>>) => {
    setter(30);
    const iv = setInterval(() => setter(p => { if (p <= 1) { clearInterval(iv); return 0; } return p - 1; }), 1000);
  };

  const handleSendRegOtp = async () => {
    setRegError("");
    if (regMobile.length !== 10) {
      setRegError("Enter a valid 10-digit mobile number first.");
      return;
    }
    setRegSendingOtp(true);
    const res = await requestOtpViaApi(regMobile, "citizen_register");
    setRegSendingOtp(false);
    if (!res.ok || !res.challengeToken) {
      setRegError(res.error ?? "Failed to dispatch registration OTP.");
      return;
    }
    setRegChallenge(res.challengeToken);
    setRegSimulated(res.simulated);
    setRegDemoOtp(res.demoOtp ?? "");
    setRegOtpSent(true);
    setRegOtpVerified(false);
    if (res.simulated && res.demoOtp) {
      setToastOtp({ mobile: regMobile, otp: res.demoOtp, key: Date.now() });
    }
    startCountdown(setRegOtpCountdown);
  };

  const handleSendLoginOtp = async () => {
    setLoginError("");
    if (loginMobile.length !== 10) {
      setLoginError("Enter a valid 10-digit mobile number first.");
      return;
    }
    if (!loginPassword) {
      setLoginError("Enter your password before requesting OTP.");
      return;
    }
    // Strictly reject unregistered numbers before ever dispatching an OTP
    const exists = findByMobile(loginMobile);
    if (!exists) {
      setLoginError("Number not registered. Please sign up first.");
      return;
    }
    const account = authenticate(loginMobile, loginPassword);
    if (!account) {
      setLoginError("Incorrect password. Please try again.");
      return;
    }

    setLoginSendingOtp(true);
    const res = await requestOtpViaApi(account.mobile, "citizen_login");
    setLoginSendingOtp(false);
    if (!res.ok || !res.challengeToken) {
      setLoginError(res.error ?? "Could not send OTP to registered mobile.");
      return;
    }

    setLoginChallenge(res.challengeToken);
    setLoginSimulated(res.simulated);
    setLoginDemoOtp(res.demoOtp ?? "");
    setLoginOtpSent(true);
    setLoginOtpVerified(false);
    if (res.simulated && res.demoOtp) {
      setToastOtp({ mobile: account.mobile, otp: res.demoOtp, key: Date.now() });
    }
    startCountdown(setLoginOtpCountdown);
  };

  // ── Fill demo ────────────────────────────────────────────────────────────
  const fillDemo = () => {
    setLoginMobile(DEMO_CITIZEN.mobile);
    setLoginPassword(DEMO_CITIZEN.password);
    setLoginChallenge("");
    setLoginDemoOtp("");
    setLoginOtpSent(false);
    setLoginOtpVerified(false);
    setLoginError("");
  };

  // ── Login submit ─────────────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    if (loginMobile.length !== 10) { setLoginError("Enter a valid 10-digit mobile number."); return; }
    if (!loginPassword)            { setLoginError("Password is required."); return; }
    if (!loginOtpVerified)         { setLoginError("Please verify your mobile via OTP before signing in."); return; }

    setLoginLoading(true);
    await new Promise(r => setTimeout(r, 600));
    setLoginLoading(false);

    const account = authenticate(loginMobile, loginPassword);
    if (!account) {
      setLoginError("Credentials changed — please re-enter and re-verify.");
      return;
    }

    setLoginSuccess(true);
    await new Promise(r => setTimeout(r, 700));

    login({
      name: account.name, mobile: account.mobile,
      wardName: account.wardName, wardId: account.wardId,
      districtName: account.districtName, districtId: account.districtId,
      initials: account.initials, role: "citizen",
      address: account.address, lat: account.lat, lng: account.lng,
      trustScore: account.trustScore,
    });
    router.push("/dashboard");
  };

  // ── Register submit ──────────────────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");
    if (!regName.trim())              { setRegError("Full name is required."); return; }
    if (regMobile.length < 10)        { setRegError("Enter a valid 10-digit mobile number."); return; }
    if (!regOtpVerified)              { setRegError("Please verify your mobile number via OTP."); return; }
    if (!regAddress.trim())           { setRegError("Permanent address is required."); return; }
    if (!regWardId)                   { setRegError("Please select your ward/area."); return; }
    if (regPassword.length < 6)       { setRegError("Password must be at least 6 characters."); return; }
    if (regPassword !== regConfirm)   { setRegError("Passwords do not match."); return; }

    setRegLoading(true);
    await new Promise(r => setTimeout(r, 700));
    setRegLoading(false);

    const initials = regName.trim().split(" ").map(p => p[0]).join("").toUpperCase().slice(0, 2);

    try {
      const account: CitizenAccount = {
        mobile:       regMobile,
        name:         regName.trim(),
        password:     regPassword,
        address:      regAddress.trim(),
        wardId:       regWardId   || "mys_03",
        wardName:     regWardName || "Ward 24 • Kuvempunagar",
        districtId:   regDistrictId   || "mysuru",
        districtName: regDistrictName || "Mysuru",
        lat:          regLat,
        lng:          regLng,
        initials,
        registeredAt: new Date().toISOString(),
        trustScore:   50,
      };
      const saved = register(account);

      setRegSuccess(true);
      await new Promise(r => setTimeout(r, 700));

      login({
        name:         saved.name,
        mobile:       saved.mobile,
        wardName:     saved.wardName,
        wardId:       saved.wardId,
        districtName: saved.districtName,
        districtId:   saved.districtId,
        initials,
        role:         "citizen",
        address:      saved.address,
        lat:          saved.lat,
        lng:          saved.lng,
        trustScore:   saved.trustScore,
      });
      router.push("/dashboard");
    } catch (err: unknown) {
      setRegError(err instanceof Error ? err.message : "Registration failed.");
    }
  };

  return (
    <div>
      {toastOtp && (
        <SmsToast
          key={toastOtp.key}
          mobile={toastOtp.mobile}
          otp={toastOtp.otp}
          onDismiss={() => setToastOtp(null)}
          lang={lang}
        />
      )}
      {/* Login / Register tabs */}
      <div className="flex bg-slate-100 rounded-xl p-1 mb-5">
        {(["login", "register"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}>
            {m === "login" ? <LogIn size={13} /> : <UserPlus size={13} />}
            {m === "login" ? t.login : t.register}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ── LOGIN FORM ── */}
        {mode === "login" ? (
          <motion.form key="login"
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }} onSubmit={handleLogin} className="space-y-4"
          >
            {/* Demo fill */}
            <button type="button" onClick={fillDemo}
              className="w-full flex items-center justify-center gap-2 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold hover:bg-emerald-100 transition-colors">
              <Zap size={12} /> Fill Demo Citizen (Ramesh Kumar)
            </button>

            {/* Mobile */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.mobileNumber}</label>
              <div className="flex">
                <span className="flex items-center px-3.5 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-sm font-semibold text-slate-600 select-none">+91</span>
                <div className="relative flex-1">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="tel" value={loginMobile}
                    onChange={e => {
                      setLoginMobile(e.target.value.replace(/\D/g,"").slice(0,10));
                      setLoginError("");
                      setLoginOtpSent(false);
                      setLoginOtpVerified(false);
                      setLoginChallenge("");
                      setLoginDemoOtp("");
                    }}
                    placeholder="98XXXXXXXX"
                    className="w-full pl-9 pr-4 py-3 bg-white border border-slate-200 rounded-r-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all"
                    maxLength={10} inputMode="numeric" required />
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.password}</label>
              <div className="relative">
                <input type={showLoginPw ? "text" : "password"} value={loginPassword}
                  onChange={e => { setLoginPassword(e.target.value); setLoginError(""); setLoginOtpSent(false); setLoginOtpVerified(false); }}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 pr-10 transition-all"
                  required />
                <button type="button" onClick={() => setShowLoginPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                  {showLoginPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* OTP verification step */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">Mobile OTP Verification</label>
              {!loginOtpSent ? (
                <button type="button" onClick={handleSendLoginOtp}
                  disabled={loginMobile.length !== 10 || !loginPassword || loginSendingOtp}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  {loginSendingOtp
                    ? <><Loader2 size={14} className="animate-spin" /> Sending OTP…</>
                    : <>Send OTP to Registered +91 {loginMobile || "XXXXXXXXXX"}</>}
                </button>
              ) : (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-3">
                  {loginSimulated && loginDemoOtp ? (
                    <div className="flex items-center justify-between bg-slate-900 rounded-lg px-3 py-2.5">
                      <div>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest mb-0.5">Simulated SMS OTP (Offline Mode)</p>
                        <p className="text-2xl font-black tracking-[0.3em] text-emerald-400 font-mono tabular-nums select-all">{loginDemoOtp}</p>
                      </div>
                      <p className="text-xs text-white/60 font-mono">+91 {maskMobile(loginMobile)}</p>
                    </div>
                  ) : (
                    <div className="bg-emerald-950 text-white rounded-lg px-3 py-2.5">
                      <p className="text-[10px] text-emerald-300 uppercase tracking-widest font-bold">Real SMS Dispatched via TextBee</p>
                      <p className="text-xs text-white/85 mt-0.5">
                        Enter the 6-digit OTP sent to your registered mobile <span className="font-mono font-bold">+91 {maskMobile(loginMobile)}</span>.
                      </p>
                    </div>
                  )}
                  <SixBoxOtp
                    challengeKey={loginChallenge}
                    onVerifyCode={(code) => verifyOtpViaApi(loginMobile, code, loginChallenge)}
                    onVerified={() => { setLoginOtpVerified(true); setLoginError(""); }}
                    onResend={handleSendLoginOtp}
                    countdown={loginOtpCountdown}
                    verified={loginOtpVerified}
                  />
                </div>
              )}
            </div>

            {/* Error */}
            <AnimatePresence>
              {loginError && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                  <AlertTriangle size={13} className="text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-700 font-medium">{loginError}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <button type="submit" disabled={loginLoading || loginSuccess}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-70 transition-all shadow-sm mt-1">
              {loginLoading ? <><Loader2 size={16} className="animate-spin" /> Verifying…</>
               : loginSuccess ? <><CheckCircle2 size={16} /> Welcome back!</>
               : <>{t.login} <ArrowRight size={16} /></>}
            </button>
          </motion.form>

        ) : (
          /* ── REGISTER FORM ── */
          <motion.form key="register"
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }} onSubmit={handleRegister} className="space-y-4"
          >
            {/* Full name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.fullName}</label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={regName} onChange={e => { setRegName(e.target.value); setRegError(""); }}
                  placeholder="Ramesh Kumar"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all"
                  required />
              </div>
            </div>

            {/* Mobile + OTP */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.mobileNumber}</label>
              <div className="flex gap-2">
                <div className="flex flex-1">
                  <span className="flex items-center px-3 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-sm font-semibold text-slate-600 select-none">+91</span>
                  <input type="tel" value={regMobile}
                    onChange={e => { setRegMobile(e.target.value.replace(/\D/g,"").slice(0,10)); setRegOtpSent(false); setRegOtpVerified(false); setRegError(""); }}
                    placeholder="98XXXXXXXX"
                    className="flex-1 px-3 py-3 bg-white border border-slate-200 rounded-r-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400"
                    maxLength={10} inputMode="numeric" required />
                </div>
                <button type="button" onClick={handleSendRegOtp}
                  disabled={regMobile.length < 10 || regOtpVerified || regSendingOtp}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    regOtpVerified ? "bg-emerald-100 text-emerald-700 cursor-default"
                    : "bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  }`}>
                  {regOtpVerified ? "Verified ✓" : regSendingOtp ? "Sending…" : t.verifyOtp}
                </button>
              </div>
            </div>

            {/* OTP input */}
            <AnimatePresence>
              {regOtpSent && !regOtpVerified && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-3">
                    {regSimulated && regDemoOtp ? (
                      <div className="flex items-center justify-between bg-slate-900 rounded-lg px-3 py-2.5">
                        <div>
                          <p className="text-[10px] text-white/40 uppercase tracking-widest mb-0.5">Simulated SMS OTP (Offline Mode)</p>
                          <p className="text-2xl font-black tracking-[0.3em] text-emerald-400 font-mono tabular-nums select-all">{regDemoOtp}</p>
                        </div>
                        <p className="text-xs text-white/60 font-mono">+91 {regMobile}</p>
                      </div>
                    ) : (
                      <div className="bg-emerald-950 text-white rounded-lg px-3 py-2.5">
                        <p className="text-[10px] text-emerald-300 uppercase tracking-widest font-bold">Real SMS Dispatched via TextBee</p>
                        <p className="text-xs text-white/85 mt-0.5">
                          Enter the 6-digit OTP sent to <span className="font-mono font-bold">+91 {regMobile}</span>.
                        </p>
                      </div>
                    )}
                    <SixBoxOtp
                      challengeKey={regChallenge}
                      onVerifyCode={(code) => verifyOtpViaApi(regMobile, code, regChallenge)}
                      onVerified={() => { setRegOtpVerified(true); setRegError(""); }}
                      onResend={handleSendRegOtp}
                      countdown={regOtpCountdown}
                      verified={regOtpVerified}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Permanent address */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                Permanent Address
              </label>
              <div className="relative">
                <MapPin size={15} className="absolute left-3.5 top-3.5 text-slate-400" />
                <textarea value={regAddress} onChange={e => { setRegAddress(e.target.value); setRegError(""); }}
                  placeholder="House no., Street, Locality, City"
                  rows={2}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all resize-none"
                  required />
              </div>
            </div>

            {/* Ward detector */}
            <WardDetector lang={lang}
              onWardSelect={(distId, distName, wardId, wardName, lat, lng) => {
                setRegDistrictId(distId);
                setRegDistrictName(distName);
                setRegWardId(wardId);
                setRegWardName(wardName);
                if (lat !== undefined) setRegLat(lat);
                if (lng !== undefined) setRegLng(lng);
                setRegError("");
              }} />

            {/* Password */}
            <PasswordField value={regPassword} onChange={v => { setRegPassword(v); setRegError(""); }}
              label={t.password} showStrength lang={lang} id="reg-pw" />

            {/* Confirm */}
            <div className="space-y-1">
              <PasswordField value={regConfirm} onChange={v => { setRegConfirm(v); setRegError(""); }}
                label={t.confirmPassword} lang={lang} id="reg-confirm" />
              {regConfirm && regPassword !== regConfirm && (
                <p className="text-xs text-red-500 font-medium">Passwords do not match</p>
              )}
            </div>

            {/* Error */}
            <AnimatePresence>
              {regError && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                  <AlertTriangle size={13} className="text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-700 font-medium">{regError}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <button type="submit" disabled={regLoading || regSuccess}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm mt-1">
              {regLoading ? <><Loader2 size={16} className="animate-spin" /> Creating account…</>
               : regSuccess ? <><CheckCircle2 size={16} /> Account Created!</>
               : <>{t.createAccount} <ChevronRight size={16} /></>}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
