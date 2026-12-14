"use client";
import { Language } from "@/lib/types";
import OfficialRosterLoginForm from "./OfficialRosterLoginForm";

interface Props { lang: Language }

export default function SubordinateForm({ lang }: Props) {
  return <OfficialRosterLoginForm role="subordinate" lang={lang} />;
}
