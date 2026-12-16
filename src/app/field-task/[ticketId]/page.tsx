"use client";
import { Suspense, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Shield } from "lucide-react";
import { useIssues } from "@/lib/issueStore";
import { parseDispatchToken, buildIssueFromTokenPayload } from "@/lib/dispatchToken";
import { analyzeCivicIssueWithAI, extractWardNumber } from "@/lib/aiAnalyzer";
import FieldExecutionCard from "@/components/subordinate/FieldExecutionCard";

function FieldTaskInner() {
  const params = useParams<{ ticketId: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("d") ?? searchParams.get("token") ?? "";
  const slug = params?.ticketId ?? "";
  const { isHydrated, dispatches, activeTokens, findIssueBySlug, registerTokenIssue } = useIssues();

  const storedIssue = slug ? findIssueBySlug(slug) : undefined;
  const parsedToken = useMemo(
    () => (token ? parseDispatchToken(token, slug) : null),
    [token, slug],
  );

  // Sync reconstructed token payload into local state/store if opened in fresh incognito or mobile device
  useEffect(() => {
    if (isHydrated && parsedToken && token && slug) {
      registerTokenIssue(token, slug);
    }
  }, [isHydrated, parsedToken, token, slug, registerTokenIssue]);

  const effectiveIssue = useMemo(() => {
    if (storedIssue) return storedIssue;
    if (!parsedToken) return undefined;
    const base = buildIssueFromTokenPayload(parsedToken);
    return {
      ...base,
      aiAnalysis: analyzeCivicIssueWithAI({
        image: base.beforeImage,
        title: base.title,
        description: base.description,
        category: base.category,
        severity: base.severity,
        districtName: base.districtName ?? parsedToken.district,
        wardName: base.wardName ?? parsedToken.ward,
        landmark: base.landmark,
        lat: base.lat,
        lng: base.lng,
      }),
    };
  }, [storedIssue, parsedToken]);

  const dispatchRecord = useMemo(() => {
    if (effectiveIssue) {
      const existing = dispatches.find((d) => d.issueId === effectiveIssue.id);
      if (existing) return existing;
    }
    if (!parsedToken || !effectiveIssue) return undefined;
    return {
      id: `disp_tok_${parsedToken.ts}`,
      ticketId: effectiveIssue.ticketId,
      issueId: effectiveIssue.id,
      title: effectiveIssue.title,
      category: effectiveIssue.category,
      districtName: parsedToken.district,
      wardNumber: extractWardNumber(parsedToken.ward),
      wardName: parsedToken.ward,
      landmark: parsedToken.landmark,
      lat: parsedToken.lat,
      lng: parsedToken.lng,
      deadline: parsedToken.deadline,
      priority: parsedToken.priority,
      subordinateName: parsedToken.subordinateName,
      subordinateEmpId: parsedToken.subordinateEmpId,
      subordinateMobile: parsedToken.subordinatePhone,
      authorityName: parsedToken.authorityName ?? "District Authority",
      authorityEmpId: parsedToken.authorityEmpId,
      instructions: parsedToken.instructions,
      aiWorkers: effectiveIssue.aiAnalysis?.workforce.totalWorkers,
      aiMaterialsText: effectiveIssue.aiAnalysis?.materials.map((m) => `${m.name} (${m.quantity})`).join(", "),
      aiBudgetInr: effectiveIssue.aiAnalysis?.estimatedTotalCostInr,
      aiPermanentFix: effectiveIssue.aiAnalysis?.permanentFixPlan,
      token,
      magicLink: `/field-task/${encodeURIComponent(slug)}?d=${encodeURIComponent(token)}`,
      dispatchLang: parsedToken.lang,
      dispatchedAt: new Date(parsedToken.ts).toISOString(),
    };
  }, [effectiveIssue, dispatches, parsedToken, slug, token]);

  const cleanSlugKey = decodeURIComponent(slug).replace(/^#/, "").trim().toUpperCase();
  const persistedTokenMatch = Boolean(token && activeTokens[cleanSlugKey]?.token === token);
  const expectedToken = dispatchRecord?.token ?? storedIssue?.dispatchToken;
  const legacySeedMatch = Boolean(storedIssue && expectedToken && token === expectedToken);
  const selfVerifyingMatch = Boolean(parsedToken);
  const tokenValid = legacySeedMatch || selfVerifyingMatch || persistedTokenMatch;

  // Wait for client hydration before concluding a token isn't found in localStorage
  if (!isHydrated && !selfVerifyingMatch && !persistedTokenMatch) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-500">
        Verifying field dispatch link…
      </div>
    );
  }

  if (!effectiveIssue || !tokenValid) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto">
            <AlertTriangle size={24} className="text-red-600" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-slate-900">
              Invalid or Expired Field Dispatch Link
            </h1>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              This mobile field task link could not be verified against an active municipal dispatch.
            </p>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <Shield size={12} /> Ask your Ward Authority to re-dispatch the SMS magic link.
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={13} /> Return to NagarPulse Portal
          </Link>
        </div>
      </div>
    );
  }

  return <FieldExecutionCard issue={effectiveIssue} dispatchRecord={dispatchRecord} />;
}

export default function FieldTaskPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-500">
          Loading field task…
        </div>
      }
    >
      <FieldTaskInner />
    </Suspense>
  );
}
