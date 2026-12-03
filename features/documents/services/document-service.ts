import type { Priority } from "@/components/shared/priority";
import { api, type Paged } from "@/lib/api-client";
import type { StaffPortal } from "@/types/auth";
import type { ClientDocument, DocumentCategory, DocumentRequest, DocumentRequestDetail, DocumentStatus, Extraction, ExtractionStatus, ExtractionUpdate, RequestStatus, StaffFolder } from "../types/document.types";

export interface DocumentListParams {
  q?: string;
  client_id?: string;
  category?: DocumentCategory;
  status?: DocumentStatus;
  /** One folder ("root" = top level); omitted = every folder. */
  folder_id?: number | "root";
  page?: number;
  pageSize?: number;
}

export interface RequestListParams {
  q?: string;
  client_id?: string;
  status?: RequestStatus;
  page?: number;
}

export interface NewRequest {
  client_id: number;
  description: string;
  period: string | null;
  due_date: string | null;
  /** The task this request is for (optional); the client sees it on the request. */
  task_id?: number | null;
  priority?: Priority;
}

/** Same-origin URL; the browser sends the auth cookie, the API checks access and streams the private file. */
export const documentFileUrl = {
  download: (portal: StaffPortal, id: number) => `/api/${portal}/documents/${id}/file`,
  view: (portal: StaffPortal, id: number) => `/api/${portal}/documents/${id}/file?view=1`,
  /** Verified invoice data of one client (optionally one month) as CSV. */
  invoicesCsv: (portal: StaffPortal, clientId: number, period?: string) =>
    `/api/${portal}/documents/extractions/export?${new URLSearchParams({ client_id: String(clientId), ...(period ? { period } : {}) })}`,
};

type ExtractionResponse = { configured: boolean; extraction: Extraction | null };

export const documentService = {
  list: (portal: StaffPortal, params: DocumentListParams) => api<Paged<ClientDocument>>(`/${portal}/documents`, { query: { ...params } }),
  setStatus: (portal: StaffPortal, id: number, status: DocumentStatus) => api<ClientDocument>(`/${portal}/documents/${id}/status`, { method: "PATCH", body: { status } }),
  upload: (portal: StaffPortal, file: File, meta: { client_id: number; category: DocumentCategory; period?: string; folder_id?: number | null }) => {
    const body = new FormData();
    body.append("file", file);
    body.append("client_id", String(meta.client_id));
    body.append("category", meta.category);
    if (meta.period) body.append("period", meta.period);
    if (meta.folder_id) body.append("folder_id", String(meta.folder_id));
    return api<ClientDocument>(`/${portal}/documents`, { method: "POST", body });
  },
  requests: (portal: StaffPortal, params: RequestListParams) => api<Paged<DocumentRequest>>(`/${portal}/documents/requests`, { query: { ...params } }),
  createRequest: (portal: StaffPortal, body: NewRequest) => api<DocumentRequest>(`/${portal}/documents/requests`, { method: "POST", body }),
  setRequestPriority: (portal: StaffPortal, id: number, priority: Priority) =>
    api<DocumentRequest>(`/${portal}/documents/requests/${id}/priority`, { method: "PATCH", body: { priority } }),
  request: (portal: StaffPortal, id: number) => api<DocumentRequestDetail>(`/${portal}/documents/requests/${id}`),
  replyToRequest: (portal: StaffPortal, id: number, body: string) =>
    api<DocumentRequestDetail>(`/${portal}/documents/requests/${id}/messages`, { method: "POST", body: { body } }),
  setRequestAssignee: (portal: StaffPortal, id: number, assigneeId: number) =>
    api<DocumentRequestDetail>(`/${portal}/documents/requests/${id}/assignee`, { method: "PATCH", body: { assignee_id: assigneeId } }),
  cancelRequest: (portal: StaffPortal, id: number) => api<DocumentRequest>(`/${portal}/documents/requests/${id}/cancel`, { method: "POST" }),
  folders: (portal: StaffPortal, clientId: number) => api<{ items: StaffFolder[] }>(`/${portal}/documents/folders`, { query: { client_id: clientId } }).then((r) => r.items),
  createFolder: (portal: StaffPortal, body: { client_id: number; parent_id: number | null; name: string }) => api<StaffFolder>(`/${portal}/documents/folders`, { method: "POST", body }),
  renameFolder: (portal: StaffPortal, id: number, name: string) => api<StaffFolder>(`/${portal}/documents/folders/${id}`, { method: "PATCH", body: { name } }),
  deleteFolder: (portal: StaffPortal, id: number) => api<void>(`/${portal}/documents/folders/${id}`, { method: "DELETE" }),
  extraction: (portal: StaffPortal, id: number) => api<ExtractionResponse>(`/${portal}/documents/${id}/extraction`),
  readInvoice: (portal: StaffPortal, id: number) => api<ExtractionResponse>(`/${portal}/documents/${id}/extraction/read`, { method: "POST" }),
  updateExtraction: (portal: StaffPortal, id: number, body: ExtractionUpdate) => api<ExtractionResponse>(`/${portal}/documents/${id}/extraction`, { method: "PATCH", body }),
  verifyExtraction: (portal: StaffPortal, id: number) => api<ExtractionResponse>(`/${portal}/documents/${id}/extraction/verify`, { method: "POST" }),
  discardExtraction: (portal: StaffPortal, id: number) => api<ExtractionResponse>(`/${portal}/documents/${id}/extraction/discard`, { method: "POST" }),
  extractions: (portal: StaffPortal, params: { client_id: number; period?: string; status?: ExtractionStatus }) =>
    api<{ configured: boolean; items: Extraction[] }>(`/${portal}/documents/extractions`, { query: { ...params } }),
  moveDocument: (portal: StaffPortal, id: number, folderId: number | null) => api<ClientDocument>(`/${portal}/documents/${id}/folder`, { method: "PATCH", body: { folder_id: folderId } }),
};
