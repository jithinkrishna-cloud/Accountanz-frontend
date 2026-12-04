import type { PortalRole } from "@/types/auth";

export type StaffType = "accountant" | "employee";
export type StaffRole = Extract<PortalRole, "bookkeeper" | "finance_manager" | "cfo" | "ops_admin">;

export const ROLES_BY_TYPE: Record<StaffType, StaffRole[]> = {
  accountant: ["bookkeeper", "finance_manager", "cfo"],
  employee: ["ops_admin"],
};

export const VERIFICATION_STATUSES = ["pending", "verified", "rejected"] as const;

export interface StaffMember {
  user_id: number;
  email: string;
  full_name: string;
  phone: string | null;
  portal_role: StaffRole;
  status: "invited" | "active" | "disabled";
  staff_type: StaffType;
  hourly_rate: number | null;
  expertise: string[] | null;
  verification_status: (typeof VERIFICATION_STATUSES)[number];
  bank_account_name: string | null;
  bank_account_last4: string | null;
  bank_ifsc: string | null;
  active_clients: number;
  experience_years: number | null;
  /** Last day of leave when they are on leave today. */
  on_leave_until: string | null;
  /** Qualifications waiting for an admin to verify. */
  pending_qualifications: number;
}

export type QualificationStatus = "pending" | "verified" | "rejected";

/** One qualification an accountant added (backend staff.qualifications.ts). */
export interface Qualification {
  id: number;
  user_id: number;
  title: string;
  issued_by: string | null;
  membership_no: string | null;
  year_obtained: number | null;
  has_certificate: boolean;
  certificate_name: string | null;
  status: QualificationStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

/** Recorded leave with its cover person (backend staff.leave.ts). */
export interface StaffLeave {
  id: number;
  user_id: number;
  start_date: string;
  end_date: string;
  cover_user_id: number;
  cover_name: string;
  note: string | null;
  state: "scheduled" | "covering" | "ended" | "cancelled";
  created_at: string;
}
