import {
  AlertTriangle,
  Car,
  Zap,
  Trash2,
  Droplets,
  Building2,
} from "lucide-react";
import { IssueCategory, IssueStatus, IssueSeverity } from "./mockData";
import React from "react";

export const CATEGORY_CONFIG: Record<
  IssueCategory,
  { label: string; icon: React.ReactNode; color: string; bg: string }
> = {
  pothole: {
    label: "Pothole",
    icon: <AlertTriangle size={14} />,
    color: "#7c3aed",
    bg: "#ede9fe",
  },
  traffic: {
    label: "Traffic Bottleneck",
    icon: <Car size={14} />,
    color: "#b45309",
    bg: "#fef3c7",
  },
  streetlight: {
    label: "Streetlight Damage",
    icon: <Zap size={14} />,
    color: "#0369a1",
    bg: "#e0f2fe",
  },
  waste: {
    label: "Waste Accumulation",
    icon: <Trash2 size={14} />,
    color: "#15803d",
    bg: "#dcfce7",
  },
  drainage: {
    label: "Drainage Issue",
    icon: <Droplets size={14} />,
    color: "#0e7490",
    bg: "#cffafe",
  },
  flyover: {
    label: "Flyover Damage",
    icon: <Building2 size={14} />,
    color: "#be123c",
    bg: "#ffe4e6",
  },
};

export const STATUS_CONFIG: Record<
  IssueStatus,
  { label: string; color: string; bg: string; ring: string }
> = {
  submitted: {
    label: "Submitted",
    color: "#dc2626",
    bg: "#fee2e2",
    ring: "#dc2626",
  },
  assigned: {
    label: "Assigned",
    color: "#7c3aed",
    bg: "#ede9fe",
    ring: "#7c3aed",
  },
  under_inspection: {
    label: "Under Inspection",
    color: "#d97706",
    bg: "#fef3c7",
    ring: "#d97706",
  },
  pending_approval: {
    label: "Pending Citizen Confirmation",
    color: "#7c3aed",
    bg: "#ede9fe",
    ring: "#7c3aed",
  },
  work_in_progress: {
    label: "Work In Progress",
    color: "#2563eb",
    bg: "#dbeafe",
    ring: "#2563eb",
  },
  proof_uploaded: {
    label: "Pending Authority Verification",
    color: "#0891b2",
    bg: "#cffafe",
    ring: "#0891b2",
  },
  resolved: {
    label: "Closed / Resolved ✓",
    color: "#059669",
    bg: "#d1fae5",
    ring: "#059669",
  },
  reopened: {
    label: "Reopened",
    color: "#ea580c",
    bg: "#ffedd5",
    ring: "#ea580c",
  },
};

export const SEVERITY_CONFIG: Record<
  IssueSeverity,
  { label: string; color: string; bg: string }
> = {
  low: { label: "Low", color: "#64748b", bg: "#f1f5f9" },
  medium: { label: "Medium", color: "#d97706", bg: "#fef3c7" },
  high: { label: "High", color: "#ea580c", bg: "#ffedd5" },
  critical: { label: "Critical", color: "#dc2626", bg: "#fee2e2" },
};
