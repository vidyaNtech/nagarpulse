"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Phone, MapPin, FileText, Clock, CheckCircle2, Award, LogOut, Languages, Pencil,
} from "lucide-react";
import { SessionUser } from "@/lib/session";
import { CitizenImpactSummary } from "@/lib/civicScore";
import { useLanguage } from "@/lib/languageStore";
import { WORK_ORDER_LANGS } from "@/lib/workOrderI18n";
import EditProfileModal from "@/components/EditProfileModal";

interface Props {
  user: SessionUser;
  submittedCount: number;
  activeCount: number;
  closedCount: number;
  impactSummary: CitizenImpactSummary;
  onClose: () => void;
  onLogout: () => void;
}

export default function CitizenProfileModal({
  user,
  submittedCount,
  activeCount,
  closedCount,
  impactSummary,
  onClose,
  onLogout,
}: Props) {
  const { lang, setLang, t, tierLabel } = useLanguage();
  const [editOpen, setEditOpen] = useState(false);

  const heading =
    lang === "kn" ? "ನಾಗರಿಕ ಪ್ರೊಫೈಲ್" : lang === "hi" ? "नागरिक प्रोफ़ाइल" : "Citizen Profile";
  const statsLabels =
    lang === "kn"
      ? { total: "ಸಲ್ಲಿಸಿದ ವರದಿಗಳು", active: "ಸಕ್ರಿಯ ವರದಿಗಳು", closed: "ಮುಚ್ಚಿದ ವರದಿಗಳು", pts: "ನಾಗರಿಕ ಅಂಕಗಳು" }
      : lang === "hi"
      ? { total: "दर्ज रिपोर्ट्स", active: "सक्रिय रिपोर्ट्स", closed: "बंद रिपोर्ट्स", pts: "नागरिक अंक" }
      : { total: "Reports Submitted", active: "Active Reports", closed: "Closed Reports", pts: "Civic Impact Points" };
  const prefLangLabel =
    lang === "kn" ? "ಆದ್ಯತೆಯ ಭಾಷೆ" : lang === "hi" ? "पसंदीदा भाषा" : "Preferred Language";

  return (
    <>
    <motion.div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-black text-base flex items-center justify-center flex-shrink-0 ring-2 ring-emerald-400/40">
              {user.initials}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider font-bold text-emerald-400">{heading}</p>
              <h2 className="text-lg font-extrabold truncate">{user.name}</h2>
              <p className="text-xs text-slate-300 font-mono flex items-center gap-1 mt-0.5">
                <Phone size={11} className="text-emerald-400" /> +91 {user.mobile}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              title="Edit Profile"
              aria-label="Edit Profile"
              className="w-8 h-8 rounded-full bg-emerald-500/20 hover:bg-emerald-500/40 flex items-center justify-center transition-colors"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              aria-label="Close profile"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Ward & District */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-start gap-2.5">
            <MapPin size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">
                {user.districtName} · {user.wardName}
              </p>
              {user.address && (
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">{user.address}</p>
              )}
            </div>
          </div>

          {/* Live Citizen Stats Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                <FileText size={13} className="text-indigo-600" /> {statsLabels.total}
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{submittedCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                <Clock size={13} className="text-amber-600" /> {statsLabels.active}
              </div>
              <p className="text-2xl font-black text-amber-700 mt-1 tabular-nums">{activeCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                <CheckCircle2 size={13} className="text-emerald-600" /> {statsLabels.closed}
              </div>
              <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">{closedCount}</p>
            </div>
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs text-amber-800 font-bold">
                <Award size={13} className="text-amber-600" /> {statsLabels.pts}
              </div>
              <p className="text-2xl font-black text-amber-900 mt-1 tabular-nums">{impactSummary.score}</p>
              <p className="text-[10px] font-bold text-amber-700 mt-0.5">{tierLabel(impactSummary.tierInfo.tier)}</p>
            </div>
          </div>

          {/* Preferred Language Switcher */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Languages size={14} className="text-emerald-600" /> {prefLangLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {WORK_ORDER_LANGS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => setLang(l.key)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    lang === l.key
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold hover:bg-red-100 transition-colors"
          >
            <LogOut size={15} /> {t.logout}
          </button>
        </div>
      </motion.div>
    </motion.div>
    <AnimatePresence>
      {editOpen && <EditProfileModal user={user} onClose={() => setEditOpen(false)} />}
    </AnimatePresence>
    </>
  );
}
