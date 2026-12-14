"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserPlus, Users, Phone, Star, Briefcase, CheckCircle2,
  AlertTriangle, X, ToggleLeft, ToggleRight, MapPin, ShieldCheck,
} from "lucide-react";
import {
  FIELD_DEPARTMENTS,
  FieldDepartment,
  Subordinate,
} from "@/lib/mockData";
import { useIssues } from "@/lib/issueStore";

interface Props {
  authorityWardId: string;
  authorityWardName: string;
  assignedWards: string[];
}

const DEPT_BADGE: Record<FieldDepartment, { cls: string }> = {
  "Road Maintenance":      { cls: "bg-violet-50 text-violet-700 border-violet-200" },
  "Streetlight/Electrical":{ cls: "bg-sky-50 text-sky-700 border-sky-200" },
  "Water Supply":          { cls: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  "Sanitation/Drainage":   { cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

function formatPhone10(mobile: string): string {
  const d = mobile.replace(/\D/g, "");
  return d.length === 10 ? `+91 ${d.slice(0, 5)}-${d.slice(5)}` : mobile;
}

export default function FieldStaffPanel({
  authorityWardId,
  authorityWardName,
  assignedWards,
}: Props) {
  const {
    fieldStaff,
    enrollFieldStaff,
    toggleFieldStaffStatus,
    getStaffActiveCount,
    getStaffRating,
  } = useIssues();

  const [deptFilter, setDeptFilter] = useState<FieldDepartment | "all">("all");
  const [showEnroll, setShowEnroll] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [empId, setEmpId] = useState(() => `MCC-FLD-${Math.floor(110 + Math.random() * 80)}`);
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState<FieldDepartment>("Road Maintenance");
  const [mobile, setMobile] = useState("");
  const [wardName, setWardName] = useState(authorityWardName);
  const [formError, setFormError] = useState("");
  const [enrolledMsg, setEnrolledMsg] = useState("");

  const wardScope = assignedWards.length > 0 ? assignedWards : [authorityWardName];
  const wardStaff = fieldStaff.filter((s) => wardScope.includes(s.wardName));
  const filteredStaff =
    deptFilter === "all"
      ? wardStaff
      : wardStaff.filter((s) => s.department === deptFilter);

  const activeCount = wardStaff.filter((s) => s.isActive).length;
  const onLeaveCount = wardStaff.length - activeCount;
  const totalTasks = wardStaff.reduce((acc, s) => acc + getStaffActiveCount(s.empId), 0);

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setEnrolledMsg("");

    const result = enrollFieldStaff({
      name,
      empId,
      designation: designation || `${department} Technician`,
      department,
      mobile,
      wardId: authorityWardId,
      wardName,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setEnrolledMsg(
      `${result.member.name} (${result.member.empId}) enrolled under ${result.member.wardName}.`,
    );
    setName("");
    setEmpId(`MCC-FLD-${Math.floor(110 + Math.random() * 880)}`);
    setDesignation("");
    setMobile("");
    setShowEnroll(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Header + Enroll CTA */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Users size={16} className="text-amber-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              Ward Field Staff Roster
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {wardScope.join(" · ")}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Enrolled workers receive instant 1-tap SMS magic links when dispatched to ward complaints.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowEnroll((o) => !o);
            setFormError("");
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors flex-shrink-0"
        >
          {showEnroll ? <X size={14} /> : <UserPlus size={14} />}
          {showEnroll ? "Close Form" : "+ Enroll Field Officer"}
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Enrolled Staff", val: wardStaff.length, cls: "text-slate-900" },
          { label: "Active Duty", val: activeCount, cls: "text-emerald-600" },
          { label: "On Leave", val: onLeaveCount, cls: "text-amber-600" },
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

      {/* Enrollment success banner */}
      <AnimatePresence>
        {enrolledMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3 text-xs text-emerald-800 font-semibold"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
              {enrolledMsg}
            </span>
            <button onClick={() => setEnrolledMsg("")} className="text-emerald-600 hover:text-emerald-800">
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* + Enroll Field Officer Form */}
      <AnimatePresence>
        {showEnroll && (
          <motion.form
            onSubmit={handleEnroll}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-white rounded-2xl border-2 border-amber-300 p-4 space-y-3 shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-amber-600" />
                Enroll Field Officer into Ward Roster
              </p>
              <span className="text-[11px] text-slate-400">Zero-login SMS dispatch enabled</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Harish Gowda"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Staff ID *
                </label>
                <input
                  type="text"
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value.toUpperCase())}
                  placeholder="MCC-FLD-106"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Department *
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as FieldDepartment)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {FIELD_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Verified 10-Digit Mobile *
                </label>
                <div className="flex">
                  <span className="px-2.5 py-2 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-xs font-semibold text-slate-500">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="98XXXXXXXX"
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-r-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Trade / Designation
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder={`e.g., ${department} Technician`}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Assigned Ward
                </label>
                {wardScope.length > 1 ? (
                  <select
                    value={wardName}
                    onChange={(e) => setWardName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {wardScope.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value={wardName}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600"
                  />
                )}
              </div>
            </div>

            {formError && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-xs text-red-700 font-medium">
                <AlertTriangle size={13} className="flex-shrink-0" />
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowEnroll(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shadow-sm"
              >
                Save to Ward Roster
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Department Filter Pills */}
      <div className="flex gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setDeptFilter("all")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            deptFilter === "all"
              ? "bg-slate-900 text-white border-transparent"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          All Departments ({wardStaff.length})
        </button>
        {FIELD_DEPARTMENTS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDeptFilter(d)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              deptFilter === d
                ? "bg-slate-900 text-white border-transparent"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {/* Staff List */}
      {filteredStaff.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
          No field officers enrolled in this department filter yet. Use{" "}
          <strong>+ Enroll Field Officer</strong> to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredStaff.map((staff) => {
            const liveTasks = getStaffActiveCount(staff.empId);
            const liveRating = getStaffRating(staff);
            const deptCls = DEPT_BADGE[staff.department]?.cls ?? "bg-slate-100 text-slate-700 border-slate-200";
            return (
              <div
                key={staff.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${
                  staff.isActive
                    ? "border-slate-200 hover:border-slate-300 shadow-sm"
                    : "border-slate-200 bg-slate-50/70 opacity-75"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold flex-shrink-0 ${
                        staff.isActive
                          ? "bg-blue-100 text-blue-700"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {staff.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 truncate">{staff.name}</p>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {staff.empId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{staff.designation}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFieldStaffStatus(staff.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors flex-shrink-0 ${
                      staff.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                    }`}
                    title="Toggle Active / On Leave"
                  >
                    {staff.isActive ? (
                      <>
                        <ToggleRight size={13} /> Active
                      </>
                    ) : (
                      <>
                        <ToggleLeft size={13} /> On Leave
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${deptCls}`}>
                    <Briefcase size={10} /> {staff.department}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                    <MapPin size={10} /> {staff.wardName}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-700 flex items-center gap-1">
                    <Phone size={11} className="text-emerald-600" />
                    {formatPhone10(staff.mobile)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        liveTasks === 0
                          ? "bg-emerald-50 text-emerald-700"
                          : liveTasks <= 1
                          ? "bg-blue-50 text-blue-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {liveTasks} task{liveTasks === 1 ? "" : "s"}
                    </span>
                    <span className="flex items-center gap-0.5 font-bold text-amber-600">
                      <Star size={11} className="fill-amber-400 text-amber-500" />
                      {liveRating.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
