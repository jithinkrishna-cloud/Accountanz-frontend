/** Self-serve signup wizard (backend modules/signup). */

export const BUSINESS_TYPES = ["private_limited", "llp", "opc", "partnership", "proprietorship", "public_limited"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const INVOICE_BANDS = ["under_50", "50_200", "200_1000", "over_1000"] as const;
export const EMPLOYEE_BANDS = ["none", "1_10", "11_50", "over_50"] as const;
export const SALES_CHANNELS = ["offline", "own_website", "marketplaces", "b2b", "services"] as const;

export type InvoiceBand = (typeof INVOICE_BANDS)[number];
export type EmployeeBand = (typeof EMPLOYEE_BANDS)[number];
export type SalesChannel = (typeof SALES_CHANNELS)[number];

export interface SignupProfile {
  description?: string | null;
  website?: string | null;
  invoices_per_month?: InvoiceBand;
  employees?: EmployeeBand;
  gst_registered?: boolean;
  channels?: SalesChannel[];
  backlog_months?: number;
}

export interface SignupPackage {
  id: number;
  name: string;
  description: string | null;
  monthly_fee: number;
  billing_cycle: "monthly" | "quarterly" | "yearly";
  scope_notes: string | null;
  team_roles: string[];
  services: string[];
}

export interface SignupQuote {
  package_id: number;
  package_name: string;
  monthly_fee: number;
  billing_cycle: SignupPackage["billing_cycle"];
  months: number;
  amount: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
  included: string[];
  scope_notes: string | null;
  backlog_months: number;
}

export interface SignupState {
  reference: string;
  /** Furthest step reached (2–9). */
  step: number;
  completed: boolean;
  stage: string;
  company: {
    legal_name: string | null;
    business_type: BusinessType | null;
    state: string | null;
    gstin: string | null;
    pan: string | null;
    accounting_software: "journl" | "none";
  };
  profile: SignupProfile;
  packages: SignupPackage[];
  recommended_package_id: number | null;
  quote: SignupQuote | null;
  invoice: { id: number; invoice_number: string; status: string; total: number; balance: number } | null;
}

export type SignupAnswers = Partial<
  Pick<SignupState["company"], "business_type" | "legal_name" | "state" | "accounting_software"> & {
    gstin: string | null;
    pan: string | null;
  } & SignupProfile
> & { step: number };
