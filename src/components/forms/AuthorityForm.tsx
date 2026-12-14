"use client";
import { Language } from "@/lib/types";
import OfficialRosterLoginForm from "./OfficialRosterLoginForm";

interface Props { lang: Language }

export default function AuthorityForm({ lang }: Props) {
  return <OfficialRosterLoginForm role="authority" lang={lang} />;
}
