"use client";
import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Shield, Loader2, ArrowRight, Lock, AlertTriangle, CheckCircle2, RefreshCw, Zap } from "lucide-react";
import PasswordField from "@/components/PasswordField";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import { useSession } from "@/lib/session";

interface Props { lang: Language }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function genOtp() { return String(Math.floor(100000 + Math.random() * 900000)); }

function SixBoxOtp({ expected, onVerified, onResend, countdown, verified, accent="amber" }:
  { expected:string; onVerified:()=>void; onResend:()=>void; countdown:number; verified:boolean; accent?:"amber"|"emerald" }) {
  const [digits,setDigits] = useState(["","","","","",""]);
  const [wrong,setWrong]   = useState(false);
  const refs = useRef<(HTMLInputElement|null)[]>([]);
  const prev = useRef(expected);

  useEffect(() => {
    if(expected!==prev.current){ prev.current=expected; setDigits(["","","","","",""]); setWrong(false); setTimeout(()=>refs.current[0]?.focus(),60); }
  },[expected]);
  useEffect(()=>{ refs.current[0]?.focus(); },[]);

  const check = (d:string[]) => {
    const v=d.join(""); if(v.length<6)return;
    if(v===expected){ setWrong(false); onVerified(); }
    else{ setWrong(true); setTimeout(()=>{ setDigits(["","","","","",""]); setWrong(false); refs.current[0]?.focus(); },700); }
  };
  const onChange=(i:number,val:string)=>{
    if(verified)return; const d=val.replace(/\D/g,"").slice(-1);
    const n=[...digits]; n[i]=d; setDigits(n); setWrong(false);
    if(d&&i<5)refs.current[i+1]?.focus(); if(d&&i===5)check(n);
  };
  const onKey=(i:number,e:KeyboardEvent<HTMLInputElement>)=>{ if(e.key==="Backspace"&&!digits[i]&&i>0)refs.current[i-1]?.focus(); };

  const filled = accent==="amber" ? "border-amber-400 bg-amber-50 text-amber-800" : "border-emerald-400 bg-emerald-50 text-emerald-800";
  const resendCls = accent==="amber" ? "text-amber-600 hover:text-amber-700" : "text-emerald-600 hover:text-emerald-700";

  if(verified) return (
    <div className={`flex items-center gap-2 rounded-xl px-4 py-3 ${accent==="amber"?"bg-amber-50 border border-amber-200":"bg-emerald-50 border border-emerald-200"}`}>
      <CheckCircle2 size={16} className={accent==="amber"?"text-amber-600":"text-emerald-600"}/>
      <span className={`font-semibold text-sm ${accent==="amber"?"text-amber-700":"text-emerald-700"}`}>OTP Verified ✓</span>
    </div>
  );
  return (
    <div className="space-y-2">
      <motion.div className="flex gap-2" animate={wrong?{x:[-6,6,-5,5,-3,3,0]}:{}} transition={{duration:0.5}}>
        {digits.map((d,i)=>(
          <input key={i} ref={el=>{refs.current[i]=el;}} type="text" inputMode="numeric" maxLength={1} value={d}
            onChange={e=>onChange(i,e.target.value)} onKeyDown={e=>onKey(i,e)}
            className={`flex-1 h-12 text-center text-lg font-black rounded-xl border-2 transition-all focus:outline-none ${
              wrong?"border-red-400 bg-red-50 text-red-600": d?filled:"border-slate-200 bg-white text-slate-900 focus:border-slate-400"
            }`}/>
        ))}
      </motion.div>
      {wrong&&<p className="text-xs text-red-600 font-medium">Wrong OTP — check the code above.</p>}
      <div className="flex justify-end text-xs">
        {countdown>0 ? <span className="text-slate-400">Resend in <strong>{countdown}s</strong></span>
          : <button type="button" onClick={onResend} className={`flex items-center gap-1 font-semibold ${resendCls}`}><RefreshCw size={11}/> Resend OTP</button>}
      </div>
    </div>
  );
}

export default function AuthorityForm({ lang }: Props) {
  const t = translations[lang];
  const router = useRouter();
  const { login } = useSession();

  const [email,setEmail]       = useState("");
  const [password,setPassword] = useState("");
  const [otp,setOtp]           = useState("");
  const [otpSent,setOtpSent]   = useState(false);
  const [otpVerified,setOtpVerified] = useState(false);
  const [countdown,setCountdown] = useState(0);
  const [loading,setLoading]   = useState(false);
  const [error,setError]       = useState("");
  const [success,setSuccess]   = useState(false);

  const emailValid = EMAIL_RE.test(email);

  const startCd = () => {
    setCountdown(30);
    const iv = setInterval(()=>setCountdown(p=>{if(p<=1){clearInterval(iv);return 0;}return p-1;}),1000);
  };
  const sendOtp = () => { const c=genOtp(); setOtp(c); setOtpSent(true); setOtpVerified(false); startCd(); };

  const fillDemo = () => { setEmail("supervisor@mysuru.gov.in"); setPassword("demo1234"); setError(""); };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!emailValid)  { setError("Enter a valid email or authority ID."); return; }
    if (!password)    { setError("Password is required."); return; }
    if (!otpSent)     { setError("Please click 'Send OTP' and verify before logging in."); return; }
    if (!otpVerified) { setError("OTP not yet verified — enter the 6-digit code shown above."); return; }
    setLoading(true);
    await new Promise(r=>setTimeout(r,900));
    setLoading(false);
    const local = email.split("@")[0].replace(/[._-]/g," ");
    const initials = local.split(" ").map(w=>w[0]?.toUpperCase()??"").join("").slice(0,2)||"AU";
    const name = local.split(" ").map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(" ")||"Ward Supervisor";
    login({ name, mobile:"9900000001", wardName:"Ward 24 • Kuvempunagar",
      wardId:"mys_03", districtName:"Mysuru", districtId:"mysuru",
      initials, role:"authority", email });
    setSuccess(true);
    setTimeout(() => router.push("/dashboard"), 800);
  };

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      <motion.div initial={{opacity:0,y:-6}} animate={{opacity:1,y:0}}
        className="flex items-center gap-2.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl px-3.5 py-3">
        <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
          <Shield size={15} className="text-amber-700"/>
        </div>
        <div>
          <p className="text-xs font-bold text-amber-800">{t.executiveAccess}</p>
          <p className="text-xs text-amber-600 mt-0.5">High-Security Authentication Gateway</p>
        </div>
      </motion.div>

      {/* Demo fill */}
      <button type="button" onClick={fillDemo}
        className="w-full flex items-center justify-center gap-2 py-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-colors">
        <Zap size={12}/> Fill Demo Ward Authority
      </button>

      {/* Email */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.govEmail}</label>
        <div className="relative">
          <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input type="text" value={email} onChange={e=>{setEmail(e.target.value);setError("");}}
            placeholder="supervisor@mysuru.gov.in"
            className={`w-full pl-10 pr-4 py-3 bg-white border rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
              email&&!emailValid?"border-red-300 focus:ring-red-400":"border-slate-200 focus:ring-amber-500 focus:border-amber-400"
            }`}/>
        </div>
      </div>

      <PasswordField value={password} onChange={v=>{setPassword(v);setError("");}} label={t.password} lang={lang} id="auth-pw"/>

      {/* OTP section */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Lock size={13} className="text-slate-500"/>
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{t.securityOtp}</label>
        </div>
        {!otpSent ? (
          <button type="button" onClick={sendOtp} disabled={!emailValid||!password}
            className="w-full py-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-sm font-semibold hover:bg-amber-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            {t.sendOtp}
          </button>
        ) : (
          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 space-y-3">
            <div className="flex items-center justify-between bg-[#0F172A] rounded-lg px-3 py-2.5">
              <div>
                <p className="text-[10px] text-white/40 uppercase tracking-widest mb-0.5">Demo Security OTP</p>
                <p className="text-2xl font-black tracking-[0.3em] text-amber-400 font-mono tabular-nums select-all">{otp}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-white/30">Issued to</p>
                <p className="text-xs font-bold text-white/60 truncate max-w-[130px]">{email}</p>
              </div>
            </div>
            <SixBoxOtp expected={otp} onVerified={()=>{setOtpVerified(true);setError("");}}
              onResend={sendOtp} countdown={countdown} verified={otpVerified} accent="amber"/>
          </div>
        )}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{opacity:0,y:-4}} animate={{opacity:1,y:0}} exit={{opacity:0}}
            className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            <AlertTriangle size={13} className="text-red-500 flex-shrink-0"/>
            <p className="text-xs text-red-700 font-medium">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <button type="submit" disabled={loading || success}
        className="w-full flex items-center justify-center gap-2 py-3.5 text-white rounded-xl font-bold text-sm transition-all shadow-md mt-1 hover:opacity-90 active:scale-[0.98]"
        style={{background:"linear-gradient(135deg,#d97706,#b45309)",boxShadow:"0 4px 14px rgba(217,119,6,0.3)"}}>
        {loading ? <><Loader2 size={16} className="animate-spin"/> {t.signingIn}</> : <>Secure Login <ArrowRight size={16}/></>}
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
            <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center">
              <CheckCircle2 size={44} className="text-amber-600" />
            </div>
            <p className="text-sm font-bold text-slate-800">Authenticated — opening authority console…</p>
          </motion.div>
        </motion.div>
      )}
    </form>
  );
}
