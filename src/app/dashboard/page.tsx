"use client";
import { useSession } from "@/lib/session";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import CitizenLayout    from "@/components/dashboard/DashboardLayout";
import SubordinateLayout from "@/components/subordinate/SubordinateLayout";
import AuthorityLayout   from "@/components/authority/AuthorityLayout";

export default function DashboardPage() {
  const { user } = useSession();
  const router   = useRouter();

  useEffect(() => {
    if (!user) router.replace("/");
  }, [user, router]);

  if (!user) return null;

  if (user.role === "subordinate") return <SubordinateLayout />;
  if (user.role === "authority")   return <AuthorityLayout />;
  return <CitizenLayout />;
}
