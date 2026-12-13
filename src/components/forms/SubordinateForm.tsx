"use client";
import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BadgeCheck, Loader2, ArrowRight, AlertTriangle, CheckCircle2, RefreshCw, Zap } from "lucide-react";
import PasswordField from "@/components/PasswordField";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useSession } from "@/lib/session";

interface Props { lang: Language }
const EMP_ID_REGEX = /^MUN-JE-\d{4}$/;
function genOtp() { return String(Math.floor(100000 + Math.random() * 900000)); }

function SixBoxOtp({ expected, onVerified, onResend, countdown, verified }:
  { expected: string; onVerified: () => void; onResend: () => void; countdown: number; verified: boolean }) {
  const [digits, setDigits] = useState(["","","","","",""]);
  const [wrong, setWrong]   = useState(false);
  const refs = useRef<(HTMLInputElement|null)[]>([]);
  const prev = useRef(expected);

  useEffect(() => {
    if (expected !== prev.current) {
      prev.current = expected;
      setDigits(["","","","","",""]);
      setWrong(false);
      setTimeout(() => refs.current[0]?.focus(), 60);
    }
  }, [expected]);
  useEffect(() => { refs.current[0]?.focus(); }, []);

  const check = (d: string[]) => {
    const v = d.join("");
    if (v.length < 6) return;
    if (v === expected) { setWrong(false); onVerified(); }
    else {
      setWrong(true);
      setTimeout(() => { setDigits(["","","","","",""]); setWrong(false); refs.current[0]?.focus(); }, 700);
    }
  };
  const onChange = (i: number, val: string) => {
    if (verified) return;
    const d = val.replace(/\D/g,"").slice(-1);
    const n = [...digits]; n[i] = d; setDigits(n); setWrong(false);
    if (d && i < 5) refs.current[i+1]?.focus();
    if (d && i === 5) check(n);
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i-1]?.focus();
  };

  if (verified) return (
    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
      <CheckCircle2 size={16} className="text-emerald-600" />
      <span className="text-emerald-700 font-semibold text-sm">OTP Verified ✓</span>
    </div>
  );
  return (
    <div className="space-y-2">
      <motion.div className="flex gap-2"
        animate={wrong ? { x:[-6,6,-5,5,-3,3,0] } : {}} transition={{ duration:0.5 }}>
        {digits.map((d,i) => (
          <input key={i} ref={el => { refs.current[i]=el; }} type="text" inputMode="numeric"
            maxLength={1} value={d} onChange={e => onChange(i, e.target.value)} onKeyDown={e => onKey(i,e)}
            className={`flex-1 h-12 text-center text-lg font-black rounded-xl border-2 transition-all focus:outline-none ${
              wrong ? "border-red-400 bg-red-50 text-red-600" :
              d ? "border-emerald-400 bg-emerald-50 text-emerald-800" :
              "border-slate-200 bg-white text-slate-900 focus:border-slate-400"
            }`} />
        ))}
      </motion.div>
      {wrong && <p className="text-xs text-red-600 font-medium">Wrong OTP — check the code above.</p>}
      <div className="flex justify-end text-xs">
        {countdown > 0
          ? <span className="text-slate-400">Resend in <strong>{countdown}s</strong></span>
          : <button type="button" onClick={onResend} className="flex items-center gap-1 text-emerald-600 font-semibold hover:text-emerald-700"><RefreshCw size={11}/> Resend OTP</button>
        }
      </div>
    </div>
  );
}

export default function SubordinateForm({ lang }: Props) {
  const t = translations[lang];
  const router = useRouter();
  const { login } = useSession();

  const [empId, setEmpId]       = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp]           = useState("");
  const [otpSent, setOtpSent]   = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState(false);

  const idValid = EMP_ID_REGEX.test(empId);

  const fmtId = (raw: string) => {
    const up = raw.toUpperCase().replace(/[^A-Z0-9-]/g,"");
    let f = up;
    if (f.startsWith("MUN") && f.length>3 && f[3]!=="-") f="MUN-"+f.slice(3);
    if (f.startsWith("MUN-JE") && f.length>6 && f[6]!=="-") f="MUN-JE-"+f.slice(6);
    return f.slice(0,11);
  };

  const startCd = () => {
    setCountdown(30);
    const iv = setInterval(() => setCountdown(p => { if(p<=1){clearInterval(iv);return 0;} return p-1; }), 1000);
  };

  const sendOtp = () => { const c=genOtp(); setOtp(c); setOtpSent(true); setOtpVerified(false); startCd(); };

  const fillDemo = () => {
    setEmpId("MUN-JE-1042");
    setPassword("demo1234");
    setError("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!idValid)     { setError("Invalid Employee ID — format: MUN-JE-XXXX"); return; }
    if (!password)    { setError("Password is required."); return; }
    if (!otpSent)     { setError("Please click 'Send OTP' and verify before logging in."); return; }
    if (!otpVerified) { setError("OTP not yet verified — enter the 6-digit code shown above."); return; }
    setLoading(true);
    await new Promise(r => setTimeout(r, 900));
    setLoading(false);
    login({ name:`Field Officer ${empId}`, mobile:"9900000000", wardName:"Ward 24 • Kuvempunagar",
      wardId:"mys_03", districtName:"Mysuru", districtId:"mysuru",
      initials:"JE"+empId.slice(-2), role:"subordinate", empId });
    setSuccess(true);
    setTimeout(() => router.push("/dashboard"), 800);
  };

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3">
        <AlertTriangle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-700 font-medium">{t.preAuthorized}</p>
      </div>

      {/* Demo fill */}
      <button type="button" onClick={fillDemo}
        className="w-full flex items-center justify-center gap-2 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl text-xs font-semibold hover:bg-blue-100 transition-colors">
        <Zap size={12} /> Fill Demo Field Officer (MUN-JE-1042)
      </button>

      {/* Employee ID */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.employeeId}</label>
        <div className="relative">
          <BadgeCheck size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={empId} onChange={e => { setEmpId(fmtId(e.target.value)); setError(""); }}
            placeholder="MUN-JE-1042"
            className={`w-full pl-10 pr-20 py-3 bg-white border rounded-xl text-sm font-mono placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
              empId.length>0 ? idValid ? "border-emerald-400 focus:ring-emerald-500" : "border-red-300 focus:ring-red-400" : "border-slate-200 focus:ring-emerald-500"
            }`} maxLength={11} />
          <AnimatePresence>
            {empId.length>0 && (
              <motion.span initial={{opacity:0,scale:0.8}} animate={{opacity:1,scale:1}} exit={{opacity:0}}
                className={`absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${idValid?"bg-emerald-100 text-emerald-700":"bg-red-50 text-red-600"}`}>
                {idValid ? <CheckCircle2 size={10}/> : <AlertTriangle size={10}/>} {idValid?"Valid":"Invalid"}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <p className="text-xs text-slate-400">{t.formatHint}</p>
      </div>

      <PasswordField value={password} onChange={v => { setPassword(v); setError(""); }} label={t.password} lang={lang} id="sub-pw" />

      {/* OTP section */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.twoFactorOtp}</label>
        {!otpSent ? (
          <button type="button" onClick={sendOtp} disabled={!idValid||!password}
            className="w-full py-2.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            {t.sendOtp}
          </button>
        ) : (
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between bg-slate-900 rounded-lg px-3 py-2.5">
              <div>
                <p className="text-[10px] text-white/40 uppercase tracking-widest mb-0.5">Demo OTP</p>
                <p className="text-2xl font-black tracking-[0.3em] text-emerald-400 font-mono tabular-nums select-all">{otp}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-white/30">Employee</p>
                <p className="text-xs font-bold text-white/60">{empId}</p>
              </div>
            </div>
            <SixBoxOtp expected={otp} onVerified={() => { setOtpVerified(true); setError(""); }}
              onResend={sendOtp} countdown={countdown} verified={otpVerified} />
          </div>
        )}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{opacity:0,y:-4}} animate={{opacity:1,y:0}} exit={{opacity:0}}
            className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            <AlertTriangle size={13} className="text-red-500 flex-shrink-0" />
            <p className="text-xs text-red-700 font-medium">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <button type="submit" disabled={loading || success}
        className="w-full flex items-center justify-center gap-2 py-3.5 text-white rounded-xl font-bold text-sm transition-all shadow-sm mt-1 hover:opacity-90 active:scale-[0.98]"
        style={{ background:"linear-gradient(135deg,#1e293b,#0f172a)" }}>
        {loading ? <><Loader2 size={16} className="animate-spin"/> {t.signingIn}</> : <>{t.login} <ArrowRight size={16}/></>}
      </button>

      {/* Success flash before navigation */}
      {success && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="fixed inset-0 z-[900] flex items-center justify-center bg-white/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex flex-col items-center gap-3"
          >
            <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 size={44} className="text-emerald-600" />
            </div>
            <p className="text-sm font-bold text-slate-800">Verified — opening your dashboard…</p>
          </motion.div>
        </motion.div>
      )}
    </form>
  );
}
