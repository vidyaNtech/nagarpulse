"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthLayout from "@/components/AuthLayout";
import { useSession } from "@/lib/session";

export default function Home() {
  const { user } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  return <AuthLayout />;
}
