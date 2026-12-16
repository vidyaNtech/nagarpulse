"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthLayout from "@/components/AuthLayout";
import { useSession } from "@/lib/session";

export default function Home() {
  const { user, isHydrated } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) return;
    if (user) router.replace("/dashboard");
  }, [isHydrated, user, router]);

  return <AuthLayout />;
}
