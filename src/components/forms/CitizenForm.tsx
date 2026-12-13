"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone, User, ArrowRight, Loader2, MessageSquare,
  LogIn, UserPlus, ChevronRight, KeyRound,
} from "lucide-react";
import OtpInputGroup from "@/components/OtpInputGroup";
import WardDetector from "@/components/WardDetector";
import PasswordField from "@/components/PasswordField";
import SmsToast from "@/components/SmsToast";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useSession } from "@/lib/session";

interface Props { lang: Language }

function genOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export default function CitizenForm({ lang }: Props) {
  const t = translations[lang];
  const router = useRouter();
  const { login } = useSession();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");

  // ── Login state ──────────────────────────────────────────────────────────
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [loginOtp, setLoginOtp] = useState("");
  const [loginOtpCountdown, setLoginOtpCountdown] = useState(0);
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtpVerified, setLoginOtpVerified] = useState(false);
  const [loginToastVisible, setLoginToastVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  // Login district/ward — citizen enters their ward even on login so the
  // map can fly to the right place
  const [loginDistrictId, setLoginDistrictId] = useState("mysuru");
  const [loginDistrictName, setLoginDistrictName] = useState("Mysuru");
  const [loginWardId, setLoginWardId] = useState("mys_03");
  const [loginWardName, setLoginWardName] = useState("Ward 24 • Kuvempunagar");

  // ── Register state ───────────────────────────────────────────────────────
  const [regName, setRegName] = useState("");
  const [regMobile, setRegMobile] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regOtp, setRegOtp] = useState("");
  const [regOtpCountdown, setRegOtpCountdown] = useState(0);
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpVerified, setRegOtpVerified] = useState(false);
  const [regToastVisible, setRegToastVisible] = useState(false);
  const [regDistrictId, setRegDistrictId] = useState("");
  const [regDistrictName, setRegDistrictName] = useState("");
  const [regWardId, setRegWardId] = useState("");
  const [regWardName, setRegWardName] = useState("");
  const [regLoading, setRegLoading] = useState(false);

  // ── Countdown helper ─────────────────────────────────────────────────────
  const startCountdown = (setter: React.Dispatch<React.SetStateAction<number>>) => {
    setter(30);
    const iv = setInterval(() => {
      setter((p: number) => {
        if (p <= 1) { clearInterval(iv); return 0; }
        return p - 1;
      });
    }, 1000);
  };

  // ── Login OTP send ───────────────────────────────────────────────────────
  const handleSendLoginOtp = () => {
    const code = genOtp();
    setLoginOtp(code);
    setLoginOtpSent(true);
    setLoginOtpVerified(false);
    setLoginToastVisible(true);
    startCountdown(setLoginOtpCountdown);
  };

  // ── Register OTP send ────────────────────────────────────────────────────
  const handleSendRegOtp = () => {
    const code = genOtp();
    setRegOtp(code);
    setRegOtpSent(true);
    setRegOtpVerified(false);
    setRegToastVisible(true);
    startCountdown(setRegOtpCountdown);
  };

  // ── Login submit ─────────────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginMode === "otp" && !loginOtpVerified) return;
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    login({
      name: "Ramesh Kumar",
      mobile,
      wardName: loginWardName,
      wardId: loginWardId,
      districtName: loginDistrictName,
      districtId: loginDistrictId,
      initials: "RK",
      role: "citizen",
    });
    router.push("/dashboard");
  };

  // ── Register submit ──────────────────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtpVerified) return;
    if (regPassword !== regConfirm) return;
    setRegLoading(true);
    await new Promise((r) => setTimeout(r, 1400));
    setRegLoading(false);
    const initials = regName.trim().split(" ").map((p) => p[0]).join("").toUpperCase().slice(0, 2);
    login({
      name: regName,
      mobile: regMobile,
      wardName: regWardName || "Ward 24 • Kuvempunagar",
      wardId: regWardId || "mys_03",
      districtName: regDistrictName || "Mysuru",
      districtId: regDistrictId || "mysuru",
      initials,
      role: "citizen",
    });
    router.push("/dashboard");
  };

  return (
    <div>
      {/* SMS toasts */}
      {loginToastVisible && loginOtp && (
        <SmsToast mobile={mobile} otp={loginOtp} onDismiss={() => setLoginToastVisible(false)} lang={lang} />
      )}
      {regToastVisible && regOtp && (
        <SmsToast mobile={regMobile} otp={regOtp} onDismiss={() => setRegToastVisible(false)} lang={lang} />
      )}

      {/* Login / Register tabs */}
      <div className="flex bg-slate-100 rounded-xl p-1 mb-5">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
              mode === m
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {m === "login" ? <LogIn size={13} /> : <UserPlus size={13} />}
            {m === "login" ? t.login : t.register}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ── LOGIN FORM ── */}
        {mode === "login" ? (
          <motion.form
            key="login"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            onSubmit={handleLogin}
            className="space-y-4"
          >
            {/* Mobile */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {t.mobileNumber}
              </label>
              <div className="flex">
                <span className="flex items-center px-3.5 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-sm font-semibold text-slate-600 select-none">
                  +91
                </span>
                <div className="relative flex-1">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="98XXXXXXXX"
                    className="w-full pl-9 pr-4 py-3 bg-white border border-slate-200 rounded-r-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all"
                    maxLength={10}
                    inputMode="numeric"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Ward detector on login — so map flies to the right district */}
            <WardDetector
              lang={lang}
              defaultDistrictId="mysuru"
              defaultWardId="mys_03"
              onWardSelect={(distId, distName, wardId, wardName) => {
                setLoginDistrictId(distId);
                setLoginDistrictName(distName);
                setLoginWardId(wardId);
                setLoginWardName(wardName);
              }}
            />

            {/* Login mode toggle */}
            <button
              type="button"
              onClick={() => {
                setLoginMode(loginMode === "password" ? "otp" : "password");
                setLoginOtpSent(false);
                setLoginOtpVerified(false);
              }}
              className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold hover:text-emerald-700 transition-colors"
            >
              {loginMode === "password" ? <MessageSquare size={13} /> : <KeyRound size={13} />}
              {loginMode === "password" ? t.loginWithOtp : "Use Password instead"}
            </button>

            <AnimatePresence mode="wait">
              {loginMode === "password" ? (
                <motion.div
                  key="pwd"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <PasswordField value={password} onChange={setPassword} lang={lang} id="login-pw" />
                </motion.div>
              ) : (
                <motion.div
                  key="otp"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="space-y-3"
                >
                  {!loginOtpSent ? (
                    <button
                      type="button"
                      disabled={mobile.length < 10}
                      onClick={handleSendLoginOtp}
                      className="w-full py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-sm font-semibold hover:bg-emerald-100 disabled:opacity-50 transition-colors"
                    >
                      {t.sendOtp}
                    </button>
                  ) : (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                      <p className="text-xs text-slate-500">
                        {t.otpSent} <span className="font-semibold text-slate-700">+91 {mobile}</span>
                      </p>
                      <OtpInputGroup
                        expectedOtp={loginOtp}
                        onVerified={() => setLoginOtpVerified(true)}
                        onResend={handleSendLoginOtp}
                        countdown={loginOtpCountdown}
                        verified={loginOtpVerified}
                        lang={lang}
                      />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading || (loginMode === "otp" && !loginOtpVerified)}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-sm mt-1"
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> {t.signingIn}</>
              ) : (
                <>{t.login} <ArrowRight size={16} /></>
              )}
            </button>
          </motion.form>

        ) : (
          /* ── REGISTER FORM ── */
          <motion.form
            key="register"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            onSubmit={handleRegister}
            className="space-y-4"
          >
            {/* Full name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {t.fullName}
              </label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Ramesh Kumar"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400 transition-all"
                  required
                />
              </div>
            </div>

            {/* Mobile + verify */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {t.mobileNumber}
              </label>
              <div className="flex gap-2">
                <div className="flex flex-1">
                  <span className="flex items-center px-3 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-sm font-semibold text-slate-600 select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    value={regMobile}
                    onChange={(e) => {
                      setRegMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                      setRegOtpSent(false);
                      setRegOtpVerified(false);
                    }}
                    placeholder="98XXXXXXXX"
                    className="flex-1 px-3 py-3 bg-white border border-slate-200 rounded-r-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-400"
                    maxLength={10}
                    inputMode="numeric"
                    required
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendRegOtp}
                  disabled={regMobile.length < 10 || regOtpVerified}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    regOtpVerified
                      ? "bg-emerald-100 text-emerald-700 cursor-default"
                      : "bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  }`}
                >
                  {regOtpVerified ? "Verified ✓" : t.verifyOtp}
                </button>
              </div>
            </div>

            {/* OTP input */}
            <AnimatePresence>
              {regOtpSent && !regOtpVerified && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                    <p className="text-xs text-slate-500">
                      {t.otpSent}{" "}
                      <span className="font-semibold text-slate-700">+91 {regMobile}</span>
                      {" — "}
                      <span className="text-amber-600 font-semibold">Check the SMS notification →</span>
                    </p>
                    <OtpInputGroup
                      expectedOtp={regOtp}
                      onVerified={() => setRegOtpVerified(true)}
                      onResend={handleSendRegOtp}
                      countdown={regOtpCountdown}
                      verified={regOtpVerified}
                      lang={lang}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* District + Ward cascading (required for registration) */}
            <WardDetector
              lang={lang}
              onWardSelect={(distId, distName, wardId, wardName) => {
                setRegDistrictId(distId);
                setRegDistrictName(distName);
                setRegWardId(wardId);
                setRegWardName(wardName);
              }}
            />

            {/* Password + strength */}
            <PasswordField
              value={regPassword}
              onChange={setRegPassword}
              label={t.password}
              showStrength
              lang={lang}
              id="reg-pw"
            />

            {/* Confirm password */}
            <div className="space-y-1">
              <PasswordField
                value={regConfirm}
                onChange={setRegConfirm}
                label={t.confirmPassword}
                lang={lang}
                id="reg-confirm"
              />
              {regConfirm && regPassword !== regConfirm && (
                <p className="text-xs text-red-500 font-medium">Passwords do not match</p>
              )}
            </div>

            {regOtpSent && !regOtpVerified && (
              <p className="text-xs text-amber-600 font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Please verify your mobile number to continue
              </p>
            )}

            <button
              type="submit"
              disabled={regLoading || !regOtpVerified || regPassword !== regConfirm || !regPassword}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-semibold text-sm hover:from-emerald-700 hover:to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm mt-1"
            >
              {regLoading ? (
                <><Loader2 size={16} className="animate-spin" /> {t.creatingAccount}</>
              ) : (
                <>{t.createAccount} <ChevronRight size={16} /></>
              )}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
