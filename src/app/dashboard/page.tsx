"use client";
import { useSession } from "@/lib/session";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import CitizenLayout    from "@/components/dashboard/DashboardLayout";
import SubordinateLayout from "@/components/subordinate/SubordinateLayout";
import AuthorityLayout   from "@/components/authority/AuthorityLayout";

export default function DashboardPage() {
  const { user, isHydrated } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) return;
    if (!user) router.replace("/");
  }, [isHydrated, user, router]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs font-semibold text-slate-500">
        Restoring NagarPulse session…
      </div>
    );
  }

  if (!user) return null;

  if (user.role === "subordinate") return <SubordinateLayout />;
  if (user.role === "authority")   return <AuthorityLayout />;
  return <CitizenLayout />;
}
