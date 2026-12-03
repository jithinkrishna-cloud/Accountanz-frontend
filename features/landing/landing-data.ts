"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

/** From GET /api/public/accountants: what anyone may see about an accountant. */
export interface PublicAccountant {
  /** URL segment for /accountants/[slug], e.g. "meera-joshi-3". */
  slug: string;
  full_name: string;
  role: string;
  expertise: string[];
  member_since: string;
}

/** From GET /api/public/packages: active packages, cheapest first. */
export interface PublicPackage {
  name: string;
  description: string | null;
  monthly_fee: number;
  billing_cycle: "monthly" | "quarterly" | "yearly";
  scope_notes: string | null;
  team_roles: string[];
  services: string[];
}

/** From GET /api/public/contact: the firm's published e-mail and phone (Settings). Blank ones are null. */
export interface PublicContact {
  company_name: string;
  email: string | null;
  phone: string | null;
}

const FIVE_MIN = 5 * 60_000;

export const usePublicAccountants = () =>
  useQuery({
    queryKey: ["public", "accountants"],
    queryFn: () => api<{ items: PublicAccountant[] }>("/public/accountants").then((r) => r.items),
    staleTime: FIVE_MIN,
  });

export const usePublicAccountant = (slug: string) =>
  useQuery({
    queryKey: ["public", "accountant", slug],
    queryFn: () => api<PublicAccountant>(`/public/accountants/${encodeURIComponent(slug)}`),
    staleTime: FIVE_MIN,
    retry: false,
  });

export const usePublicPackages = () =>
  useQuery({
    queryKey: ["public", "packages"],
    queryFn: () => api<{ items: PublicPackage[] }>("/public/packages").then((r) => r.items),
    staleTime: FIVE_MIN,
  });

export const usePublicContact = () =>
  useQuery({
    queryKey: ["public", "contact"],
    queryFn: () => api<PublicContact>("/public/contact"),
    staleTime: FIVE_MIN,
  });

export const ROLE_NAME: Record<string, string> = {
  bookkeeper: "Bookkeeper",
  finance_manager: "Finance manager",
  reviewer: "Reviewer",
  cfo: "CFO",
};
