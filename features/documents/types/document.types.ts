import type { Priority } from "@/components/shared/priority";
export const DOCUMENT_CATEGORIES = ["sales_invoice", "purchase_bill", "receipt", "bank_statement", "gst", "other"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
export const DOCUMENT_STATUSES = ["new", "reviewed", "rejected"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  sales_invoice: "Sales invoice",
  purchase_bill: "Purchase bill",
  receipt: "Receipt",
  bank_statement: "Bank statement",
  gst: "GST",
  other: "Other",
};

export const REQUEST_STATUSES = ["open", "fulfilled", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface ClientDocument {
  id: number;
  client_id: number;
  client_name: string;
  category: DocumentCategory;
  period: string | null;
  file_name: string;
  mime_type: string | null;
  status: DocumentStatus;
  uploaded_by_email: string | null;
  uploaded_by_name: string | null;
  from_client: 0 | 1;
  /** Document Centre folder; null = top level. */
  folder_id: number | null;
  /** Where it is filed in the Document Centre ("Bank / 2026"); null = top level. */
  folder_path?: string | null;
  request_id: number | null;
  created_at: string;
  /** Invoice reading (OCR); null = not read. */
  extraction_status: ExtractionStatus | null;
}

export type ExtractionStatus = "queued" | "processing" | "ready" | "verified" | "failed" | "discarded";

export interface ExtractionCheck {
  level: "error" | "warning" | "info";
  field: string | null;
  message: string;
}

/** Invoice data read from a bill by the OCR service, as a bookkeeper reviews it. */
export interface Extraction {
  id: number;
  document_id: number;
  client_id: number;
  status: ExtractionStatus;
  error_message: string | null;
  voucher_type: string | null;
  party_name: string | null;
  party_gstin: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  taxable_amount: number | null;
  gst_rate: number | null;
  gst_amount: number | null;
  total_amount: number | null;
  suggested_ledger: string | null;
  suggested_group: string | null;
  /** 0-100. */
  confidence: number | null;
  line_items: { description?: string; quantity?: number; rate?: number; amount?: number }[] | null;
  verified_by_name: string | null;
  verified_at: string | null;
  file_name: string;
  category: DocumentCategory;
  period: string | null;
  mime_type: string | null;
  updated_at: string;
  checks: ExtractionCheck[];
}

export type ExtractionUpdate = Partial<Pick<Extraction, "voucher_type" | "party_name" | "party_gstin" | "invoice_number" | "invoice_date" | "taxable_amount" | "gst_rate" | "gst_amount" | "total_amount" | "suggested_ledger" | "suggested_group">>;

/** A Document Centre folder of one client, as staff see it. Any depth: parent_id is another folder (null = top level). */
export interface StaffFolder {
  id: number;
  client_id: number;
  parent_id: number | null;
  name: string;
  /** 1 = made by the accounting team (shared with the client and the team); 0 = the client's own folder. */
  staff_folder: 0 | 1;
  created_at: string;
  /** For client folders: the accountants the client shared it with directly. */
  shared_with: { user_id: number; full_name: string }[];
}

export interface DocumentRequest {
  id: number;
  /** "CR-10042", derived from the id. */
  reference: string;
  client_id: number;
  client_name: string;
  description: string;
  requested_by_email: string | null;
  due_date: string | null;
  period: string | null;
  status: RequestStatus;
  priority: Priority;
  /** Who handles it on the team (null = unassigned). */
  assignee_id: number | null;
  assignee_name: string | null;
  /** Messages in the request's conversation. */
  messages: number;
  task_id: number | null;
  task_title: string | null;
  /** The folder files sent for this request land in ("Nov 2026 / Bank reconciliation / Bank statements"). */
  folder_id: number | null;
  created_at: string;
}

/** One message in a request's conversation (shared by both portals). */
export interface RequestMessage {
  id: number;
  body: string;
  created_at: string;
  author: string | null;
  author_id: number | null;
  from_client: 0 | 1;
}

/** A request as staff open it. */
export interface DocumentRequestDetail extends Omit<DocumentRequest, "messages"> {
  can_assign: boolean;
  can_reply: boolean;
  /** Who it can be assigned to (only when can_assign). */
  assignees: { id: number; full_name: string; role: string }[];
  messages: RequestMessage[];
}
