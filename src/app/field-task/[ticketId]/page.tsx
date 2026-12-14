"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Shield } from "lucide-react";
import { useIssues } from "@/lib/issueStore";
import FieldExecutionCard from "@/components/subordinate/FieldExecutionCard";

function FieldTaskInner() {
  const params = useParams<{ ticketId: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { dispatches, findIssueBySlug } = useIssues();

  const issue = params?.ticketId ? findIssueBySlug(params.ticketId) : undefined;
  const dispatchRecord = issue
    ? dispatches.find((d) => d.issueId === issue.id)
    : undefined;

  const expectedToken = dispatchRecord?.token ?? issue?.dispatchToken;
  const tokenValid = !!issue && !!expectedToken && token === expectedToken;

  if (!issue || !tokenValid) {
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

  return <FieldExecutionCard issue={issue} dispatchRecord={dispatchRecord} />;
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
