"use client";
import type { Priority } from "@/components/shared/priority";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { StaffPortal } from "@/types/auth";
import {
  documentService,
  type DocumentListParams,
  type NewRequest,
  type RequestListParams,
} from "../services/document-service";
import type {
  DocumentCategory,
  DocumentStatus,
  ExtractionStatus,
  ExtractionUpdate,
} from "../types/document.types";

const key = (portal: StaffPortal) => [portal, "documents"] as const;

export const useDocuments = (portal: StaffPortal, params: DocumentListParams) =>
  useQuery({
    queryKey: [...key(portal), "list", params],
    queryFn: () => documentService.list(portal, params),
    placeholderData: keepPreviousData,
  });

export const useDocumentRequests = (
  portal: StaffPortal,
  params: RequestListParams,
) =>
  useQuery({
    queryKey: [...key(portal), "requests", params],
    queryFn: () => documentService.requests(portal, params),
    placeholderData: keepPreviousData,
  });

/** Document changes also move workspace counts (dashboard, my clients, closing checklist). */
function useRefresh(portal: StaffPortal) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: key(portal) });
    void qc.invalidateQueries({ queryKey: ["team", "workspace"] });
  };
}

export function useSetDocumentStatus(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: DocumentStatus }) =>
      documentService.setStatus(portal, id, status),
    onSettled: refresh,
  });
}

export function useUploadDocument(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: (v: {
      file: File;
      client_id: number;
      category: DocumentCategory;
      period?: string;
      folder_id?: number | null;
    }) => documentService.upload(portal, v.file, v),
    onSuccess: refresh,
  });
}

export function useCreateRequest(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: (body: NewRequest) =>
      documentService.createRequest(portal, body),
    onSuccess: refresh,
  });
}

/** One client's Document Centre folders (those this person can see). */
export const useStaffFolders = (portal: StaffPortal, clientId: number | null) =>
  useQuery({
    queryKey: [...key(portal), "folders", clientId],
    queryFn: () => documentService.folders(portal, clientId!),
    enabled: clientId !== null,
  });

/** Create / rename / delete folders and move files; every change refreshes folders and documents. */
export function useStaffFolderActions(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return {
    create: useMutation({
      mutationFn: (body: {
        client_id: number;
        parent_id: number | null;
        name: string;
      }) => documentService.createFolder(portal, body),
      onSuccess: refresh,
    }),
    rename: useMutation({
      mutationFn: ({ id, name }: { id: number; name: string }) =>
        documentService.renameFolder(portal, id, name),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: number) => documentService.deleteFolder(portal, id),
      onSuccess: refresh,
    }),
    move: useMutation({
      mutationFn: ({ id, folderId }: { id: number; folderId: number | null }) =>
        documentService.moveDocument(portal, id, folderId),
      onSuccess: refresh,
    }),
  };
}

export function useSetRequestPriority(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: ({ id, priority }: { id: number; priority: Priority }) =>
      documentService.setRequestPriority(portal, id, priority),
    onSuccess: refresh,
  });
}

/** One request with its conversation (null = closed sheet). */
export const useDocumentRequest = (portal: StaffPortal, id: number | null) =>
  useQuery({
    queryKey: [...key(portal), "request", id],
    queryFn: () => documentService.request(portal, id!),
    enabled: id !== null,
  });

export function useReplyToRequest(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: string }) =>
      documentService.replyToRequest(portal, id, body),
    onSuccess: refresh,
  });
}

export function useSetRequestAssignee(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: ({ id, assigneeId }: { id: number; assigneeId: number }) =>
      documentService.setRequestAssignee(portal, id, assigneeId),
    onSuccess: refresh,
  });
}

export function useCancelRequest(portal: StaffPortal) {
  const refresh = useRefresh(portal);
  return useMutation({
    mutationFn: (id: number) => documentService.cancelRequest(portal, id),
    onSuccess: refresh,
  });
}

// ── Invoice data (OCR) ──

const reading = (s: ExtractionStatus | undefined | null) =>
  s === "queued" || s === "processing";

/** One document's invoice data. Refreshes every few seconds while the service is still reading it. */
export const useExtraction = (portal: StaffPortal, documentId: number | null) =>
  useQuery({
    queryKey: [...key(portal), "extraction", documentId],
    queryFn: () => documentService.extraction(portal, documentId!),
    enabled: documentId !== null,
    refetchInterval: (q) =>
      reading(q.state.data?.extraction?.status) ? 4000 : false,
  });

export const useExtractions = (
  portal: StaffPortal,
  params: { client_id: number; period?: string; status?: ExtractionStatus },
) =>
  useQuery({
    queryKey: [...key(portal), "extractions", params],
    queryFn: () => documentService.extractions(portal, params),
    placeholderData: keepPreviousData,
    // Quick while something is being read; otherwise every 30s so new uploads (e.g. from the client) show up.
    refetchInterval: (q) =>
      q.state.data?.items.some((x) => reading(x.status)) ? 5000 : 30_000,
  });

/** Review actions on one document's invoice data; each refreshes the lists (status column, review list). */
export function useExtractionActions(portal: StaffPortal, documentId: number) {
  const refresh = useRefresh(portal);
  const opts = { onSuccess: refresh };
  return {
    read: useMutation({
      mutationFn: () => documentService.readInvoice(portal, documentId),
      ...opts,
    }),
    update: useMutation({
      mutationFn: (body: ExtractionUpdate) =>
        documentService.updateExtraction(portal, documentId, body),
      ...opts,
    }),
    verify: useMutation({
      mutationFn: () => documentService.verifyExtraction(portal, documentId),
      ...opts,
    }),
    discard: useMutation({
      mutationFn: () => documentService.discardExtraction(portal, documentId),
      ...opts,
    }),
  };
}
