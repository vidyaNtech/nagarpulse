"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserPlus, Users, Phone, Star, CheckCircle2,
  AlertTriangle, X, ToggleLeft, ToggleRight, MapPin, ShieldCheck, Pencil,
} from "lucide-react";
import {
  FIELD_DEPARTMENTS,
  FieldDepartment,
} from "@/lib/mockData";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { REAL_TEST_PHONES } from "@/lib/officialRoster";
import { extractWardNumber } from "@/lib/aiAnalyzer";
import { useIssues } from "@/lib/issueStore";

interface Props {
  districtId: string;
  districtName: string;
  authorityWardId: string;
  authorityWardName: string;
  assignedWards: string[];
}

function formatPhone10(mobile: string): string {
  const d = mobile.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)}-${d.slice(5)}` : mobile;
}

export default function FieldStaffPanel({
  districtId,
  districtName,
  authorityWardId,
  authorityWardName,
}: Props) {
  const {
    fieldStaff,
    getSubordinateForWard,
    upsertWardSubordinate,
    toggleFieldStaffStatus,
    getStaffActiveCount,
    getStaffRating,
  } = useIssues();

  const district = KARNATAKA_DISTRICTS.find((d) => d.id === districtId) ?? KARNATAKA_DISTRICTS[0];
  const districtWards = district?.wards ?? [{ id: authorityWardId, name: authorityWardName, lat: 12.3, lng: 76.6 }];

  const [editingWardId, setEditingWardId] = useState<string | null>(null);
  const [targetWardId, setTargetWardId] = useState<string>("");
  const [name, setName] = useState("");
  const [empId, setEmpId] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState<FieldDepartment>("Road Maintenance");
  const [mobile, setMobile] = useState<string>(REAL_TEST_PHONES[0]);
  const [formError, setFormError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const openEditor = (wardId: string, wardName: string) => {
    const existing = getSubordinateForWard(districtId, wardId, wardName);
    const wardNo = extractWardNumber(wardName);
    const code = districtId.slice(0, 3).toUpperCase();
    setEditingWardId(wardId);
    setTargetWardId(wardId);
    setName(existing?.name ?? "");
    setEmpId(existing?.empId ?? `${code}-WD${wardNo.padStart(2, "0")}-JE`);
    setDesignation(existing?.designation ?? `Ward ${wardNo} Dedicated Field Engineer`);
    setDepartment(existing?.department ?? "Road Maintenance");
    setMobile(existing?.mobile ?? REAL_TEST_PHONES[0]);
    setFormError("");
    setSavedMsg("");
  };

  const handleSaveWardSub = (e: React.FormEvent, defaultWardId: string, defaultWardName: string) => {
    e.preventDefault();
    setFormError("");
    const chosenWard =
      districtWards.find((w) => w.id === targetWardId) ??
      { id: defaultWardId, name: defaultWardName };
    const result = upsertWardSubordinate({
      districtId,
      districtName,
      wardId: chosenWard.id,
      wardName: chosenWard.name,
      name,
      empId,
      mobile,
      designation,
      department,
      isActive: true,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setSavedMsg(
      `Saved ${result.member.name} (${result.member.empId}) → ${chosenWard.name} (+91 ${result.member.mobile}). Persisted across sessions.`,
    );
    setEditingWardId(null);
  };

  const wardPairs = districtWards.map((ward) => ({
    ward,
    wardNumber: extractWardNumber(ward.name),
    subordinate:
      fieldStaff.find((s) => s.wardId === ward.id || s.wardName === ward.name) ??
      getSubordinateForWard(districtId, ward.id, ward.name),
  }));

  const activeCount = wardPairs.filter((p) => p.subordinate?.isActive).length;
  const totalTasks = wardPairs.reduce(
    (sum, p) => sum + (p.subordinate ? getStaffActiveCount(p.subordinate.empId) : 0),
    0,
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Users size={16} className="text-amber-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              1-to-1 Ward Subordinate Registry — {districtName} District
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {districtWards.length} Wards Mapped
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Each ward maps to one dedicated Subordinate. Dispatches automatically route to that ward&apos;s officer via SMS &amp; WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openEditor(districtWards[0].id, districtWards[0].name)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors flex-shrink-0"
        >
          <UserPlus size={14} /> Edit / Reassign Ward Officer
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "District Wards", val: districtWards.length, cls: "text-slate-900" },
          { label: "Active Ward Officers", val: activeCount, cls: "text-emerald-600" },
          { label: "Active Dispatches", val: totalTasks, cls: "text-blue-600" },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 text-center"
          >
            <p className={`text-lg font-black tabular-nums ${item.cls}`}>{item.val}</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      {/* Success toast */}
      <AnimatePresence>
        {savedMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3 text-xs text-emerald-800 font-semibold"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
              {savedMsg}
            </span>
            <button onClick={() => setSavedMsg("")} className="text-emerald-600 hover:text-emerald-800">
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ward-by-Ward Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {wardPairs.map(({ ward, wardNumber, subordinate }) => {
          const isEditing = editingWardId === ward.id;
          const liveTasks = subordinate ? getStaffActiveCount(subordinate.empId) : 0;
          const liveRating = subordinate ? getStaffRating(subordinate) : 4.8;

          return (
            <div
              key={ward.id}
              className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${
                isEditing
                  ? "border-amber-400 ring-2 ring-amber-300/40 shadow-md"
                  : subordinate?.isActive
                  ? "border-slate-200 hover:border-slate-300 shadow-sm"
                  : "border-slate-200 bg-slate-50/70"
              }`}
            >
              {/* Ward Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-900 text-white">
                    <MapPin size={10} /> Ward #{wardNumber}
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 mt-1 truncate">{ward.name}</p>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {subordinate && (
                    <button
                      type="button"
                      onClick={() => toggleFieldStaffStatus(subordinate.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                        subordinate.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {subordinate.isActive ? (
                        <><ToggleRight size={13} /> Active</>
                      ) : (
                        <><ToggleLeft size={13} /> Off</>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingWardId(null) : openEditor(ward.id, ward.name))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold hover:bg-amber-100 transition-colors"
                  >
                    {isEditing ? <X size={11} /> : <Pencil size={11} />}
                    {isEditing ? "Close" : "Edit"}
                  </button>
                </div>
              </div>

              {isEditing ? (
                <form
                  onSubmit={(e) => handleSaveWardSub(e, ward.id, ward.name)}
                  className="space-y-2.5 pt-2 border-t border-slate-100"
                >
                  <p className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                    <ShieldCheck size={12} className="text-amber-600" />
                    Assign Subordinate for {ward.name}
                  </p>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                      Ward Assignment
                    </label>
                    <select
                      value={targetWardId || ward.id}
                      onChange={(e) => setTargetWardId(e.target.value)}
                      className="w-full px-2.5 py-2 min-h-[44px] bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {districtWards.map((dw) => (
                        <option key={dw.id} value={dw.id}>
                          {dw.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Officer Full Name"
                      className="px-2.5 py-2 min-h-[44px] bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                    <input
                      type="text"
                      value={empId}
                      onChange={(e) => setEmpId(e.target.value.toUpperCase())}
                      placeholder="Staff ID (e.g. MYS-WD24-JE)"
                      className="px-2.5 py-2 min-h-[44px] bg-white border border-slate-200 rounded-lg text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as FieldDepartment)}
                      className="px-2.5 py-2 min-h-[44px] bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {FIELD_DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit mobile"
                      className="px-2.5 py-2 min-h-[44px] bg-white border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>
                  {/* Quick-pick from 4 real numbers */}
                  <div className="flex flex-wrap gap-1 items-center">
                    <span className="text-[10px] text-slate-400 font-semibold">Quick real numbers:</span>
                    {REAL_TEST_PHONES.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setMobile(num)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                          mobile === num
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  {formError && (
                    <p className="text-[11px] text-red-600 font-medium flex items-center gap-1">
                      <AlertTriangle size={11} /> {formError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors"
                  >
                    Save Ward #{extractWardNumber((districtWards.find((w) => w.id === targetWardId) ?? ward).name)} Officer
                  </button>
                </form>
              ) : subordinate ? (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-extrabold flex-shrink-0">
                        {subordinate.avatar}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {subordinate.name}{" "}
                          <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-slate-600 ml-1">
                            {subordinate.empId}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{subordinate.designation}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-700 flex items-center gap-1">
                      <Phone size={11} className="text-emerald-600" />
                      {formatPhone10(subordinate.mobile)}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700">
                        {liveTasks} active
                      </span>
                      <span className="flex items-center gap-0.5 font-bold text-amber-600">
                        <Star size={11} className="fill-amber-400 text-amber-500" />
                        {liveRating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                  No subordinate assigned yet — click Edit to bind one.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
