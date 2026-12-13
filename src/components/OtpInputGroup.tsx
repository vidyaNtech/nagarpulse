"use client";
import { useRef, useState, useEffect, KeyboardEvent, ClipboardEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { Language } from "@/lib/types";
import { translations } from "@/lib/i18n";

interface Props {
  length?: number;
  /** The actual generated OTP to validate against. If omitted, any complete entry is accepted. */
  expectedOtp?: string;
  onVerified: () => void;
  onResend: () => void;
  countdown: number;
  verified: boolean;
  lang: Language;
}

export default function OtpInputGroup({
  length = 6,
  expectedOtp,
  onVerified,
  onResend,
  countdown,
  verified,
  lang,
}: Props) {
  const t = translations[lang];
  const [values, setValues] = useState<string[]>(Array(length).fill(""));
  const [shaking, setShaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => { refs.current[0]?.focus(); }, []);

  // Clear cells when OTP changes (resend)
  const prevExpected = useRef(expectedOtp);
  useEffect(() => {
    if (expectedOtp && expectedOtp !== prevExpected.current) {
      setValues(Array(length).fill(""));
      setErrorMsg("");
      prevExpected.current = expectedOtp;
      setTimeout(() => refs.current[0]?.focus(), 50);
    }
  }, [expectedOtp, length]);

  const triggerError = (msg: string) => {
    setShaking(true);
    setErrorMsg(msg);
    setValues(Array(length).fill(""));
    setTimeout(() => {
      setShaking(false);
      refs.current[0]?.focus();
    }, 600);
  };

  const validate = (otp: string) => {
    if (!expectedOtp) {
      onVerified();
      return;
    }
    if (otp === expectedOtp) {
      setErrorMsg("");
      onVerified();
    } else {
      triggerError("Invalid OTP. Please check the code sent to your mobile.");
    }
  };

  const handleChange = (i: number, val: string) => {
    if (verified) return;
    const digit = val.replace(/\D/g, "").slice(-1);
    const next = [...values];
    next[i] = digit;
    setValues(next);
    setErrorMsg("");
    if (digit && i < length - 1) refs.current[i + 1]?.focus();
    const full = next.join("");
    if (full.length === length && !full.includes("")) validate(full);
  };

  const handleKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !values[i] && i > 0) {
      refs.current[i - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (verified) return;
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    const next = Array(length).fill("");
    pasted.split("").forEach((ch, idx) => { next[idx] = ch; });
    setValues(next);
    setErrorMsg("");
    const focusIdx = Math.min(pasted.length, length - 1);
    refs.current[focusIdx]?.focus();
    if (pasted.length === length) validate(pasted);
  };

  return (
    <div className="space-y-3">
      <AnimatePresence mode="wait">
        {verified ? (
          <motion.div
            key="verified"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3"
          >
            <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
            <span className="text-emerald-700 font-semibold text-sm">{t.verified} ✓</span>
          </motion.div>
        ) : (
          <motion.div
            key="otp-input"
            animate={shaking ? { x: [-5, 5, -5, 5, -3, 3, 0] } : {}}
            transition={{ duration: 0.5 }}
            className="flex gap-2 justify-between"
          >
            {values.map((val, i) => (
              <input
                key={i}
                ref={(el) => { refs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={val}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onPaste={handlePaste}
                aria-label={`OTP digit ${i + 1}`}
                className={`otp-cell tabular flex-1 transition-all ${
                  val ? "filled" : ""
                } ${shaking ? "error" : ""}`}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error message */}
      <AnimatePresence>
        {errorMsg && !verified && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
          >
            <XCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-600 font-medium">{errorMsg}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Countdown / resend */}
      {!verified && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 tabular-nums">
            {countdown > 0 && (
              <span>
                {t.resendIn}{" "}
                <span className="font-bold text-slate-700">{countdown}s</span>
              </span>
            )}
          </span>
          {countdown === 0 && (
            <button
              type="button"
              onClick={onResend}
              className="text-emerald-600 font-semibold hover:text-emerald-700 transition-colors"
            >
              {t.resendOtp}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
