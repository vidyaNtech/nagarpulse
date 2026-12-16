"use client";
import { motion, AnimatePresence } from "framer-motion";
import { Role, Language } from "@/lib/types";
import { translations } from "@/lib/i18n";
import CityWireframe from "./CityWireframe";
import MunicipalSeal from "./MunicipalSeal";
import LanguageSwitcher from "./LanguageSwitcher";
import {
  Users, HardHat, Shield, TrendingUp, CheckCircle2, Activity,
  MapPin, Wrench, FileBarChart,
} from "lucide-react";

interface Props {
  role: Role;
  lang: Language;
  onLangChange: (l: Language) => void;
}

const roleData = {
  citizen: {
    badge: "Citizen Portal",
    badgeStyle: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    icon: <Users size={16} />,
    headline: "Report • Track • Earn Civic Rewards",
    subline: "Be the change in your ward. File issues, track resolutions, and earn civic points for active participation.",
    ticker: "1,420+ Issues Resolved · 94% SLA Compliance",
    tickerIcon: <TrendingUp size={12} />,
    card: {
      title: "My Ward Dashboard",
      items: [
        { icon: <Activity size={12} />, text: "14 issues active in Ward 24", color: "text-amber-400" },
        { icon: <CheckCircle2 size={12} />, text: "Road repair — Closed ✓", color: "text-emerald-400" },
        { icon: <MapPin size={12} />, text: "Kuvempunagar · SLA 72h", color: "text-sky-400" },
      ],
    },
  },
  subordinate: {
    badge: "Field Engineer",
    badgeStyle: "bg-sky-500/20 text-sky-300 border-sky-500/30",
    icon: <HardHat size={16} />,
    headline: "Field Inspection · Resource Estimation · Geo-Verified Closure",
    subline: "Execute ward-level field operations, log site inspections, and close issues with geotagged proof.",
    ticker: "38 Tasks Assigned · 6 Pending Closures",
    tickerIcon: <Wrench size={12} />,
    card: {
      title: "JE Field Clearance",
      items: [
        { icon: <Wrench size={12} />, text: "Pothole repair — Ward 18", color: "text-amber-400" },
        { icon: <CheckCircle2 size={12} />, text: "Drain inspection — Verified", color: "text-emerald-400" },
        { icon: <MapPin size={12} />, text: "GPS: 12.9716° N, 77.5946° E", color: "text-sky-400" },
      ],
    },
  },
  authority: {
    badge: "Governance Shield",
    badgeStyle: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    icon: <Shield size={16} />,
    headline: "Budget Sign-Off · SLA Escalation Watch · Ward Analytics",
    subline: "Oversee municipal operations, approve expenditure, and monitor SLA compliance across all wards.",
    ticker: "₹4.2Cr Budget Active · 3 SLA Escalations",
    tickerIcon: <FileBarChart size={12} />,
    card: {
      title: "Governance Overview",
      items: [
        { icon: <FileBarChart size={12} />, text: "Q2 Budget: ₹4.2 Cr approved", color: "text-amber-400" },
        { icon: <Activity size={12} />, text: "3 wards below 80% SLA", color: "text-red-400" },
        { icon: <CheckCircle2 size={12} />, text: "Commissioner sign-off due", color: "text-emerald-400" },
      ],
    },
  },
};

export default function CivicShowcasePanel({ role, lang, onLangChange }: Props) {
  const t = translations[lang];
  const localizedRoles = {
    citizen: {
      ...roleData.citizen,
      badge: lang === "kn" ? "ನಾಗರಿಕ ಪೋರ್ಟಲ್" : lang === "hi" ? "नागरिक पोर्टल" : roleData.citizen.badge,
      headline: lang === "kn" ? "ವರದಿ ಮಾಡಿ • ಟ್ರ್ಯಾಕ್ ಮಾಡಿ • ನಾಗರಿಕ ಅಂಕ ಗಳಿಸಿ" : lang === "hi" ? "रिपोर्ट करें • ट्रैक करें • नागरिक अंक कमाएं" : roleData.citizen.headline,
      subline: lang === "kn" ? "ನಿಮ್ಮ ವಾರ್ಡ್ ಬದಲಾವಣೆಯ ಭಾಗವಾಗಿ. ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ ಮತ್ತು ನಾಗರಿಕ ಅಂಕಗಳನ್ನು ಗಳಿಸಿ." : lang === "hi" ? "अपने वार्ड में बदलाव लाएं। समस्याएं दर्ज करें, समाधान ट्रैक करें और नागरिक अंक कमाएं।" : roleData.citizen.subline,
    },
    subordinate: roleData.subordinate,
    authority: {
      ...roleData.authority,
      badge: lang === "kn" ? "ಆಡಳಿತ ಕವಚ" : lang === "hi" ? "शासन कवच" : roleData.authority.badge,
      headline: lang === "kn" ? "ಬಜೆಟ್ ಅನುಮೋದನೆ · SLA ಎಚ್ಚರಿಕೆ · ವಾರ್ಡ್ ವಿಶ್ಲೇಷಣೆ" : lang === "hi" ? "बजट स्वीकृति · SLA निगरानी · वार्ड विश्लेषण" : roleData.authority.headline,
      subline: lang === "kn" ? "ಪುರಸಭಾ ಕಾರ್ಯಾಚರಣೆಗಳನ್ನು ಮೇಲ್ವಿಚಾರಣೆ ಮಾಡಿ ಮತ್ತು ಎಲ್ಲಾ ವಾರ್ಡ್‌ಗಳಲ್ಲಿ SLA ಅನುಸರಣೆಯನ್ನು ಪರಿಶೀಲಿಸಿ." : lang === "hi" ? "नगरपालिका कार्यों की निगरानी करें, व्यय स्वीकृत करें और सभी वार्डों में SLA अनुपालन देखें।" : roleData.authority.subline,
    },
  };
  const data = localizedRoles[role];

  return (
    <div className="relative h-full flex flex-col overflow-hidden bg-gradient-to-br from-[#0F172A] to-[#1E293B]">
      {/* Animated background wireframe */}
      <CityWireframe />

      {/* Top bar: language switcher */}
      <div className="relative z-10 flex justify-end p-4 pb-0">
        <LanguageSwitcher current={lang} onChange={onLangChange} dark />
      </div>

      {/* Main content */}
      <div className="relative z-10 flex flex-col flex-1 items-center justify-center px-8 py-6 text-center">
        {/* Seal */}
        <MunicipalSeal />

        {/* Brand */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-4 mb-8"
        >
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Nagar<span className="text-emerald-400">Pulse</span>
          </h1>
          <p className="text-slate-400 text-xs mt-1.5 max-w-[220px] leading-relaxed">
            {t.tagline}
          </p>
        </motion.div>

        {/* Role-specific content — cross-fades */}
        <AnimatePresence mode="wait">
          <motion.div
            key={role}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className="w-full max-w-xs space-y-4"
          >
            {/* Role badge */}
            <div className="flex justify-center">
              <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${data.badgeStyle}`}>
                {data.icon}
                {data.badge}
              </span>
            </div>

            {/* Headline */}
            <h2 className="text-white font-bold text-base leading-snug">
              {data.headline}
            </h2>

            {/* Subline */}
            <p className="text-slate-400 text-xs leading-relaxed">
              {data.subline}
            </p>

            {/* Live mini card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left space-y-2.5 backdrop-blur-sm">
              <p className="text-white text-xs font-semibold opacity-80">{data.card.title}</p>
              {data.card.items.map((item, i) => (
                <div key={i} className={`flex items-center gap-2 text-xs ${item.color}`}>
                  <span className="flex-shrink-0">{item.icon}</span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>

            {/* Live ticker */}
            <div className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2">
              <span className="text-emerald-400 flex-shrink-0">{data.tickerIcon}</span>
              <span className="text-xs text-slate-300 tabular font-medium">{data.ticker}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="relative z-10 p-4 text-center">
        <p className="text-slate-600 text-xs">
          NagarDrishti Digital Platform · v2.4 · 
          <span className="text-slate-500"> Powered by e-Governance</span>
        </p>
      </div>
    </div>
  );
}
