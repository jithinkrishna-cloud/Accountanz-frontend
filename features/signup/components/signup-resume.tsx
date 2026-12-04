"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCompany } from "@/features/client-portal/hooks/use-client-portal";

/** Sends an owner who hasn't finished the signup wizard back to it (they land in the portal after logging in). */
export function SignupResume() {
  const { data: company } = useCompany();
  const router = useRouter();
  useEffect(() => {
    if (company?.signup_pending) router.replace("/register");
  }, [company?.signup_pending, router]);
  return null;
}
