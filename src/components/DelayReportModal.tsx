"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { X, Clock, AlertTriangle, Send, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/lib/languageStore";

interface Props {
  ticketId: string;
  issueTitle: string;
  onClose: () => void;
  onSubmit: (reason: string, extraHours: number, extraTimeLabel: string) => void;
}

const EXTRA_TIME_OPTIONS: { hours: number; label: string; kn: string; hi: string }[] = [
  { hours: 6,  label: "+6 hours",  kn: "+6 ಗಂಟೆಗಳು",  hi: "+6 घंटे" },
  { hours: 12, label: "+12 hours", kn: "+12 ಗಂಟೆಗಳು", hi: "+12 घंटे" },
  { hours: 24, label: "+24 hours", kn: "+24 ಗಂಟೆಗಳು", hi: "+24 घंटे" },
  { hours: 48, label: "+2 days",   kn: "+2 ದಿನಗಳು",    hi: "+2 दिन" },
  { hours: 72, label: "+3 days",   kn: "+3 ದಿನಗಳು",    hi: "+3 दिन" },
];

const QUICK_REASONS = [
  "Heavy rainfall / waterlogging preventing hot-mix asphalt or concrete curing",
  "Underground utility cable / water-main clearance required before excavation",
  "Specialized hydraulic / boom-lift machinery scheduled for next ward shift",
  "High peak-hour traffic corridor requiring night barricading window",
];

export default function DelayReportModal({ ticketId, issueTitle, onClose, onSubmit }: Props) {
  const { lang } = useLanguage();
  const [reason, setReason] = useState("");
  const [selectedHours, setSelectedHours] = useState<number>(24);
  const [submitting, setSubmitting] = useState(false);

  const selectedOpt = EXTRA_TIME_OPTIONS.find((o) => o.hours === selectedHours) ?? EXTRA_TIME_OPTIONS[2];
  const copy =
    lang === "kn"
      ? {
          title: "ವಿಳಂಬ ವರದಿ / ಹೆಚ್ಚುವರಿ ಸಮಯ ವಿನಂತಿ",
          reasonLbl: "ಆರಂಭಿಕ ಸಮಯದಲ್ಲಿ ಏಕೆ ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ?",
          placeholder: "ನಾಗರಿಕರಿಗೆ ತಲುಪುವ ಸ್ಪಷ್ಟ ಕಾರಣವನ್ನು ನಮೂದಿಸಿ…",
          extraLbl: "ಅಗತ್ಯವಿರುವ ಹೆಚ್ಚುವರಿ ಸಮಯ",
          cancel: "ರದ್ದುಮಾಡಿ",
          submit: "ನಾಗರಿಕರಿಗೆ ಉತ್ತರ ಕಳುಹಿಸಿ ಮತ್ತು ಸಮಯ ವಿಸ್ತರಿಸಿ",
        }
      : lang === "hi"
      ? {
          title: "देरी रिपोर्ट / अतिरिक्त समय अनुरोध",
          reasonLbl: "प्रारंभिक समय में कार्य पूरा क्यों नहीं हो सकता?",
          placeholder: "नागरिक को भेजने के लिए स्पष्ट कारण लिखें…",
          extraLbl: "अतिरिक्त आवश्यक समय",
          cancel: "रद्द करें",
          submit: "नागरिक को जवाब भेजें व समय बढ़ाएं",
        }
      : {
          title: "Report Delay / Request Extra Time",
          reasonLbl: "Reason work cannot finish within initial window *",
          placeholder: "Explain clearly to the reporting citizen why additional time is required…",
          extraLbl: "Additional Time Needed",
          cancel: "Cancel",
          submit: "Send Delay Update to Citizen",
        };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setSubmitting(true);
    onSubmit(reason.trim(), selectedOpt.hours, selectedOpt.label);
    setSubmitting(false);
    onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-200 overflow-hidden"
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 14 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-amber-700 to-orange-700 text-white px-5 py-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-mono text-amber-200">{ticketId}</p>
            <h3 className="text-base font-extrabold flex items-center gap-1.5 truncate">
              <Clock size={16} /> {copy.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center flex-shrink-0"
            aria-label="Close delay modal"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 line-clamp-2">
            {issueTitle}
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              {copy.extraLbl}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EXTRA_TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.hours}
                  type="button"
                  onClick={() => setSelectedHours(opt.hours)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    selectedHours === opt.hours
                      ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-amber-50"
                  }`}
                >
                  {lang === "kn" ? opt.kn : lang === "hi" ? opt.hi : opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              {copy.reasonLbl}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              placeholder={copy.placeholder}
              className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:border-amber-500 resize-none"
            />
          </div>

          <div className="flex items-start gap-2 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 text-[11px] text-sky-900">
            <AlertTriangle size={13} className="text-sky-600 flex-shrink-0 mt-0.5" />
            <span>
              Updates ticket SLA window by <strong>{selectedOpt.label}</strong> and notifies the reporting citizen directly.
            </span>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
            >
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={!reason.trim() || submitting}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-bold transition-colors shadow-sm"
            >
              {submitting ? <CheckCircle2 size={14} /> : <Send size={13} />} {copy.submit}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
