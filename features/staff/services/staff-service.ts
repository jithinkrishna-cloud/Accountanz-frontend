import { api, type Paged } from "@/lib/api-client";
import type { Qualification, StaffLeave, StaffMember, StaffType } from "../types/staff.types";

export interface StaffUpdate {
  full_name?: string;
  phone?: string | null;
  portal_role?: string;
  status?: "active" | "disabled";
  hourly_rate?: number | null;
  expertise?: string[];
  verification_status?: string;
  bank_account_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  /** Required when disabling or rejecting someone who still has clients or open work. */
  handover_to?: number;
}

export const staffService = {
  list: (params: { type: StaffType; q?: string; page?: number }) => api<Paged<StaffMember>>("/admin/staff", { query: params }),
  get: (id: number) => api<StaffMember>(`/admin/staff/${id}`),
  invite: (body: { staff_type: StaffType; full_name: string; email: string; phone: string; portal_role: string }) =>
    api<StaffMember & { invite_url: string; email_sent: boolean }>("/admin/staff/invite", { method: "POST", body }),
  /** New one-time link to set a password (also emailed); earlier links stop working. */
  inviteLink: (id: number) => api<{ invite_url: string; expires_in_days: number; email_sent: boolean }>(`/admin/staff/${id}/invite-link`, { method: "POST" }),
  /** Only people with no work history can be deleted; the API explains why otherwise. */
  remove: (id: number) => api<void>(`/admin/staff/${id}`, { method: "DELETE" }),
  /** `ended_assignments` > 0 when rejecting someone ended their client access. */
  update: (id: number, body: StaffUpdate) => api<StaffMember & { ended_assignments: number }>(`/admin/staff/${id}`, { method: "PATCH", body }),
  qualifications: (id: number) => api<Qualification[]>(`/admin/staff/${id}/qualifications`),
  verifyQualification: (qid: number, body: { decision: "verified" | "rejected"; note?: string | null }) =>
    api<Qualification>(`/admin/staff/qualifications/${qid}/verify`, { method: "POST", body }),
  /** Opened in a new tab (same-origin, cookie auth). */
  certificateUrl: (qid: number) => `/api/admin/staff/qualifications/${qid}/certificate`,
  leave: (id: number) => api<StaffLeave[]>(`/admin/staff/${id}/leave`),
  addLeave: (id: number, body: { start_date: string; end_date: string; cover_user_id: number; note?: string | null }) =>
    api<StaffLeave>(`/admin/staff/${id}/leave`, { method: "POST", body }),
  cancelLeave: (id: number, leaveId: number) => api<StaffLeave>(`/admin/staff/${id}/leave/${leaveId}`, { method: "DELETE" }),
};

/** An accountant's own profile (team portal). */
export const myProfileService = {
  get: () => api<{ experience_years: number | null; verification_status: string; qualifications: Qualification[] }>("/team/me/profile"),
  setExperience: (experience_years: number | null) => api<{ experience_years: number | null }>("/team/me/experience", { method: "PUT", body: { experience_years } }),
  addQualification: (form: FormData) => api<Qualification>("/team/me/qualifications", { method: "POST", body: form }),
  removeQualification: (qid: number) => api<void>(`/team/me/qualifications/${qid}`, { method: "DELETE" }),
  certificateUrl: (qid: number) => `/api/team/me/qualifications/${qid}/certificate`,
};
