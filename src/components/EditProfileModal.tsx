"use client";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Save, User, Phone, MapPin, Lock, Loader2, CheckCircle2 } from "lucide-react";
import { SessionUser, useSession } from "@/lib/session";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";

interface Props {
  user: SessionUser;
  onClose: () => void;
}

export default function EditProfileModal({ user, onClose }: Props) {
  const { updateUser } = useSession();

  const [name, setName]             = useState(user.name);
  const [mobile, setMobile]         = useState(user.mobile);
  const [districtId, setDistrictId] = useState(user.districtId);
  const [wardId, setWardId]         = useState(user.wardId);
  const [password, setPassword]     = useState("");
  const [saving, setSaving]         = useState(false);
  const [saved, setSaved]           = useState(false);
  const [error, setError]           = useState("");

  const selectedDistrict = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
  const wards = selectedDistrict?.wards ?? [];
  const selectedWard = wards.find((w) => w.id === wardId);

  // Reset ward when district changes
  useEffect(() => {
    if (!wards.find((w) => w.id === wardId)) {
      setWardId(wards[0]?.id ?? "");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [districtId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanName = name.trim();
    const cleanMobile = mobile.replace(/\D/g, "");
    if (!cleanName) { setError("Name is required."); return; }
    if (!/^\d{10}$/.test(cleanMobile)) { setError("Enter a valid 10-digit mobile number."); return; }
    if (password && password.length < 6) { setError("Password must be at least 6 characters."); return; }

    setSaving(true);

    const dist = KARNATAKA_DISTRICTS.find((d) => d.id === districtId);
    const ward = dist?.wards.find((w) => w.id === wardId);

    const patch: Partial<SessionUser> = {
      name: cleanName,
      mobile: cleanMobile,
      districtId,
      districtName: dist?.name ?? user.districtName,
      wardId,
      wardName: ward?.name ?? user.wardName,
      lat: ward?.lat ?? user.lat,
      lng: ward?.lng ?? user.lng,
      initials: cleanName.split(/\s+/).map((p) => p[0]?.toUpperCase() ?? "").join("").slice(0, 2) || user.initials,
    };

    // Persist to /api/profiles
    try {
      await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanMobile,
          name: cleanName,
          district: districtId,
          ward: wardId,
          ...(password ? { password } : {}),
          role: user.role,
        }),
      });
    } catch {
      // non-fatal — still update local session
    }

    // Update localStorage profile key
    if (typeof window !== "undefined") {
      const storageKey = user.role === "authority" ? "authorityProfile" : "citizenProfile";
      try {
        const existing = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}") as Record<string, unknown>;
        window.localStorage.setItem(storageKey, JSON.stringify({
          ...existing,
          ...patch,
          ...(password ? { password } : {}),
        }));
      } catch { /* ignore */ }
    }

    // Update session immediately — location changes reflect without page reload
    updateUser(patch);

    setSaving(false);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 900);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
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
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center ring-2 ring-emerald-400/40">
              {user.initials}
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-emerald-400">Edit Profile</p>
              <p className="text-sm font-bold">{user.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <User size={12} /> Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 transition-colors bg-slate-50"
            />
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <Phone size={12} /> Mobile Number
            </label>
            <div className="flex">
              <span className="flex items-center px-3 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl text-sm font-semibold text-slate-600 select-none">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="10-digit mobile"
                className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-r-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 transition-colors bg-slate-50"
              />
            </div>
          </div>

          {/* District */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <MapPin size={12} /> District
            </label>
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 transition-colors bg-slate-50"
            >
              {KARNATAKA_DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          {/* Ward */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <MapPin size={12} /> Ward
            </label>
            <select
              value={wardId}
              onChange={(e) => setWardId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 transition-colors bg-slate-50"
            >
              {wards.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            {selectedWard && (
              <p className="text-xs text-slate-400 pl-1">
                📍 {selectedDistrict?.name} · {selectedWard.name}
              </p>
            )}
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
              <Lock size={12} /> New Password <span className="text-slate-400 font-normal normal-case">(optional)</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200 transition-colors bg-slate-50"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
              <span className="text-red-600 text-xs font-medium">{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || saved}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
              saved
                ? "bg-emerald-500 text-white"
                : "bg-emerald-600 hover:bg-emerald-700 text-white"
            }`}
          >
            {saving ? (
              <><Loader2 size={15} className="animate-spin" /> Saving…</>
            ) : saved ? (
              <><CheckCircle2 size={15} /> Saved!</>
            ) : (
              <><Save size={15} /> Save Changes</>
            )}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}
