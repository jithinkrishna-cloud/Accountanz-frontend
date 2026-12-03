"use client";

import { FilePlus2, FileText, Folder, FolderOpen, MessageSquare, Upload, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { DocumentViewer } from "@/features/client-portal/components/document-viewer";
import { useStaffClientOptions } from "@/features/workspace/hooks/use-workspace";
import { applyApiError } from "@/lib/form-errors";
import { formatDate, formatPeriod, humanize } from "@/lib/format";
import type { StaffPortal } from "@/types/auth";
import { useCancelRequest, useDocumentRequests, useDocuments, useSetRequestPriority } from "../hooks/use-documents";
import { PRIORITIES, PRIORITY_LABEL, PriorityBadge, type Priority } from "@/components/shared/priority";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { documentFileUrl } from "../services/document-service";
import {
  CATEGORY_LABELS,
  DOCUMENT_CATEGORIES,
  DOCUMENT_STATUSES,
  REQUEST_STATUSES,
  type ClientDocument,
  type DocumentCategory,
  type DocumentRequest,
  type DocumentStatus,
  type RequestStatus,
} from "../types/document.types";
import { RequestDocumentsDialog, UploadDocumentDialog } from "./document-dialogs";
import { ClientInvoices, InvoiceCell, InvoiceDataSheet } from "./invoice-data";
import { RequestSheet } from "./request-sheet";
import { DocumentStatusCell, StaffFolderExplorer } from "./staff-folder-explorer";

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="bg-card rounded-xl border shadow-xs">
      <header className="border-b px-5 py-4">
        <h2 className="font-medium">{title}</h2>
        <p className="text-muted-foreground text-xs">{subtitle}</p>
      </header>
      {children}
    </section>
  );
}

/** Open requests: pick a priority in place. Fulfilled and cancelled ones just show theirs. */
function RequestPriorityCell({ portal, request }: { portal: StaffPortal; request: DocumentRequest }) {
  const set = useSetRequestPriority(portal);
  const badge = <PriorityBadge priority={request.priority} pill={request.priority === "urgent" || request.priority === "high"} />;
  if (request.status !== "open") return badge;
  return (
    <Select
      value={request.priority}
      disabled={set.isPending}
      onValueChange={(v) =>
        void set.mutateAsync({ id: request.id, priority: v as Priority }).then(
          () => toast.success(`Priority set to ${PRIORITY_LABEL[v as Priority]}`),
          (err: unknown) => applyApiError(err),
        )
      }
    >
      <SelectTrigger size="sm" className="h-7 w-[7.5rem] border-transparent bg-transparent px-1.5 shadow-none hover:border-input" aria-label={`Priority of ${request.description}`} onClick={(e) => e.stopPropagation()}>
        <SelectValue>{badge}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((p) => <SelectItem key={p} value={p}><PriorityBadge priority={p} /></SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function CancelRequestButton({ portal, request }: { portal: StaffPortal; request: DocumentRequest }) {
  const cancel = useCancelRequest(portal);
  if (request.status !== "open") return null;
  const run = async () => {
    try {
      await cancel.mutateAsync(request.id);
      toast.success("Request cancelled");
    } catch (err) {
      applyApiError(err);
    }
  };
  return (
    <Button variant="ghost" size="sm" disabled={cancel.isPending} onClick={() => void run()} aria-label={`Cancel request: ${request.description}`}>
      <X className="size-4" /> Cancel
    </Button>
  );
}

/** Files the OCR service can read (PDFs and images). */
const READABLE = /^(application\/pdf|image\/(png|jpe?g|webp))$/i;

const docColumns = (portal: StaffPortal, onOpen: (doc: ClientDocument) => void, onInvoice: (doc: ClientDocument) => void): Column<ClientDocument>[] => [
  {
    key: "document",
    header: "Document",
    cell: (d) => (
      <div className="max-w-56">
        <button type="button" onClick={() => onOpen(d)} className="text-primary inline-flex max-w-full items-center gap-1.5 font-medium hover:underline">
          <FileText className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{d.file_name}</span>
        </button>
        {d.folder_path && (
          <p className="text-muted-foreground flex items-center gap-1 truncate pl-5.5 text-xs" title={d.folder_path}>
            <Folder className="size-3 shrink-0" aria-hidden /> <span className="truncate">{d.folder_path}</span>
          </p>
        )}
        {(d.extraction_status || READABLE.test(d.mime_type ?? "")) && (
          <div className="mt-1 pl-5.5"><InvoiceCell status={d.extraction_status} onOpen={() => onInvoice(d)} /></div>
        )}
      </div>
    ),
  },
  { key: "client", header: "Client", cell: (d) => d.client_name },
  {
    key: "category",
    header: "Category",
    hideOnMobile: true,
    cell: (d) => (
      <div className="whitespace-nowrap">
        {CATEGORY_LABELS[d.category]}
        <span className="text-muted-foreground block text-xs">{d.period ? formatPeriod(d.period) : "No period"}</span>
      </div>
    ),
  },
  {
    key: "uploaded",
    header: "Uploaded by",
    hideOnMobile: true,
    cell: (d) => (
      <span className="text-muted-foreground">
        {d.uploaded_by_name ?? d.uploaded_by_email ?? "—"}
        {d.uploaded_by_name && <span className="text-xs"> · {d.from_client ? "client" : "team"}</span>}
      </span>
    ),
  },
  { key: "status", header: "Status", cell: (d) => <DocumentStatusCell portal={portal} doc={d} /> },
];

const requestColumns = (portal: StaffPortal, onOpen: (r: DocumentRequest) => void, openFolder?: (folderId: number, clientId: number) => void): Column<DocumentRequest>[] => [
  {
    key: "request",
    header: "Request",
    cell: (r) => (
      <div className="max-w-64 min-w-0">
        <button type="button" onClick={() => onOpen(r)} className="group block max-w-full text-left">
          <span className="text-muted-foreground block font-mono text-xs">{r.reference}</span>
          <span className="text-primary block truncate font-medium group-hover:underline">{r.description}</span>
        </button>
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <span className="truncate">{r.assignee_name ?? "Unassigned"}</span>
          {r.messages > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5" aria-label={`${r.messages} message${r.messages === 1 ? "" : "s"}`}>
              <MessageSquare className="size-3" aria-hidden /> {r.messages}
            </span>
          )}
        </p>
      </div>
    ),
  },
  { key: "priority", header: "Priority", hideOnMobile: true, cell: (r) => <RequestPriorityCell portal={portal} request={r} /> },
  { key: "task", header: "Task", hideOnMobile: true, cell: (r) => <span className="text-muted-foreground">{r.task_title ?? "—"}</span> },
  { key: "client", header: "Client", cell: (r) => r.client_name },
  { key: "period", header: "Period", hideOnMobile: true, cell: (r) => (r.period ? formatPeriod(r.period) : "—") },
  { key: "asked", header: "Asked by", hideOnMobile: true, cell: (r) => <span className="text-muted-foreground">{r.requested_by_email ?? "—"}</span> },
  { key: "due", header: "Due", hideOnMobile: true, cell: (r) => formatDate(r.due_date) },
  { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
  {
    key: "actions",
    header: "",
    cell: (r) => (
      <div className="flex justify-end gap-1">
        {openFolder && r.folder_id !== null && (
          <Button variant="ghost" size="sm" onClick={() => openFolder(r.folder_id!, r.client_id)} aria-label={`Open the folder for: ${r.description}`}>
            <FolderOpen className="size-4" /> Folder
          </Button>
        )}
        <CancelRequestButton portal={portal} request={r} />
      </div>
    ),
  },
];

/** Left-hand client list: All clients, then each client. */
function ClientList({ clients, value, onChange }: { clients: { value: string; label: string }[]; value?: string; onChange: (v?: string) => void }) {
  const item = (key: string, label: string, selected: boolean, onClick: () => void, icon: React.ReactNode) => (
    <li key={key} className="shrink-0">
      <button
        type="button"
        onClick={onClick}
        aria-current={selected ? "true" : undefined}
        className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors", selected ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted text-foreground")}
      >
        {icon}
        <span className="truncate">{label}</span>
      </button>
    </li>
  );
  return (
    <nav aria-label="Clients" className="bg-card rounded-xl border p-2 shadow-xs lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto">
      <p className="text-muted-foreground hidden px-3 pt-1 pb-2 text-xs font-medium tracking-wide uppercase lg:block">Clients</p>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {item("all", "All clients", value === undefined, () => onChange(undefined), <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />)}
        {clients.map((c) => item(c.value, c.label, value === c.value, () => onChange(c.value), <Folder className="size-4 shrink-0 text-amber-500" aria-hidden />))}
      </ul>
    </nav>
  );
}

/** Opens the request named in ?request=ID (links from notifications), then drops it from the address. */
function RequestFromLink({ onOpen }: { onOpen: (id: number) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = Number(params.get("request"));
  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) return;
    onOpen(id);
    router.replace(pathname, { scroll: false });
  }, [id, onOpen, router, pathname]);
  return null;
}

export function DocumentCentre({ portal = "admin" }: { portal?: StaffPortal }) {
  const clients = useStaffClientOptions(portal);
  const [docQ, setDocQ] = useState("");
  const [clientId, setClientId] = useState<string>();
  const [category, setCategory] = useState<DocumentCategory>();
  const [status, setStatus] = useState<DocumentStatus>();
  const [docPage, setDocPage] = useState(1);
  const [reqQ, setReqQ] = useState("");
  const [reqStatus, setReqStatus] = useState<RequestStatus>("open");
  const [reqPage, setReqPage] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<ClientDocument | null>(null);
  const [invoiceDoc, setInvoiceDoc] = useState<number | null>(null);
  const [openRequest, setOpenRequest] = useState<number | null>(null);
  // The folder open in the explorer (one client selected); null = the client's top level.
  const [folder, setFolder] = useState<number | null>(null);
  const docs = useDocuments(portal, { q: docQ, client_id: clientId, category, status, page: docPage });
  // Opens a request's folder, switching to its client first when "All clients" is shown.
  const openRequestFolder = (folderId: number, forClient: number) => {
    if (clientId !== String(forClient)) { setClientId(String(forClient)); setDocPage(1); setReqPage(1); }
    setFolder(folderId);
    document.getElementById("client-folders")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const requests = useDocumentRequests(portal, { q: reqQ, client_id: clientId, status: reqStatus, page: reqPage });
  const filtered = !!(docQ || clientId || category || status);

  return (
    <>
      <PageHeader
        title={portal === "admin" ? "Document Centre" : "Documents"}
        description={portal === "admin" ? "Every file and every request, across all clients." : "Files and requests for the clients you're assigned to."}
        actions={
          <>
            <Button variant="outline" onClick={() => setUploading(true)}><Upload className="size-4" /> Upload</Button>
            <Button onClick={() => setRequesting(true)}><FilePlus2 className="size-4" /> Request documents</Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <ClientList clients={clients.data ?? []} value={clientId} onChange={(v) => { setClientId(v); setFolder(null); setDocPage(1); setReqPage(1); }} />
      <div className="min-w-0 space-y-6">
        <Section title="Document requests" subtitle="What the team has asked clients for. Uploading against a request marks it fulfilled.">
          <div className="flex flex-col flex-wrap gap-3 border-b p-4 sm:flex-row">
            <SearchInput value={reqQ} onChange={(v) => { setReqQ(v); setReqPage(1); }} placeholder="Search requests or CR number" />
            <FilterSelect
              allLabel="Open"
              value={reqStatus === "open" ? undefined : reqStatus}
              onChange={(v) => { setReqStatus((v as RequestStatus | undefined) ?? "open"); setReqPage(1); }}
              options={REQUEST_STATUSES.filter((s) => s !== "open").map((s) => ({ value: s, label: humanize(s) }))}
            />
          </div>
          <DataTable
            columns={requestColumns(portal, (r) => setOpenRequest(r.id), openRequestFolder)}
            rows={requests.data?.items}
            rowKey={(r) => r.id}
            isLoading={requests.isLoading}
            error={requests.error}
            onRetry={() => void requests.refetch()}
            empty={{ title: reqStatus === "open" ? "Nothing outstanding" : `No ${reqStatus} requests`, description: reqStatus === "open" ? "No client owes the team a document right now." : undefined }}
            pagination={requests.data && { ...requests.data, onPageChange: setReqPage }}
          />
        </Section>

        {clientId ? (
          <>
            <ClientInvoices key={`inv-${clientId}`} portal={portal} clientId={Number(clientId)} />
            <StaffFolderExplorer key={clientId} portal={portal} clientId={Number(clientId)} current={folder} onOpen={setFolder} />
          </>
        ) : (
        <>
        <Section title="Documents" subtitle="Stored privately. Only people with access to the client can open them.">
          <div className="flex flex-col flex-wrap gap-3 border-b p-4 sm:flex-row">
            <SearchInput value={docQ} onChange={(v) => { setDocQ(v); setDocPage(1); }} placeholder="Search documents" />
            <FilterSelect
              allLabel="All categories"
              value={category}
              onChange={(v) => { setCategory(v as DocumentCategory | undefined); setDocPage(1); }}
              options={DOCUMENT_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            />
            <FilterSelect
              allLabel="All statuses"
              value={status}
              onChange={(v) => { setStatus(v as DocumentStatus | undefined); setDocPage(1); }}
              options={DOCUMENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </div>
          <DataTable
            columns={docColumns(portal, setViewing, (d) => setInvoiceDoc(d.id))}
            rows={docs.data?.items}
            rowKey={(d) => d.id}
            isLoading={docs.isLoading}
            error={docs.error}
            onRetry={() => void docs.refetch()}
            empty={{ title: filtered ? "No documents match" : "No documents yet", description: filtered ? undefined : "Files clients upload appear here." }}
            pagination={docs.data && { ...docs.data, onPageChange: setDocPage }}
          />
        </Section>
        </>
        )}
      </div>
      </div>
      <RequestDocumentsDialog portal={portal} open={requesting} onOpenChange={setRequesting} />
      <UploadDocumentDialog portal={portal} open={uploading} onOpenChange={setUploading} />
      <Suspense fallback={null}>
        <RequestFromLink onOpen={setOpenRequest} />
      </Suspense>
      <RequestSheet portal={portal} requestId={openRequest} onClose={() => setOpenRequest(null)} onOpenFolder={openRequestFolder} />
      <InvoiceDataSheet portal={portal} documentId={invoiceDoc} onClose={() => setInvoiceDoc(null)} />
      <DocumentViewer
        doc={viewing}
        viewUrl={(id) => documentFileUrl.view(portal, id)}
        downloadUrl={(id) => documentFileUrl.download(portal, id)}
        onClose={() => setViewing(null)}
      />
    </>
  );
}
