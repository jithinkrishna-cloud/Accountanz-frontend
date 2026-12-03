"use client";

import { PriorityBadge } from "@/components/shared/priority";
import { ChevronDown, Eye, FileText, ListChecks, MessageSquare, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { formatDate, formatPeriod, humanize, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RequestConversation } from "@/features/documents/components/request-conversation";
import { usePortalRequestConversation, usePortalRequests, useReplyToRequest } from "../hooks/use-client-portal";
import { portalFileUrl } from "../services/client-portal-service";
import type { PortalRequest } from "../types/client-portal.types";
import { STAGE_OF, StagePill } from "./client-progress";
import { CompanyGate } from "./company-gate";
import { DocumentExplorer } from "./document-explorer";
import { DocumentViewer } from "./document-viewer";
import { Card, ListBody } from "./portal-ui";
import { UploadDialog } from "./upload-dialog";

/** Document Centre: the client's folders (any depth) and files. */
export function ClientDocuments() {
  return <CompanyGate>{() => <DocumentExplorer />}</CompanyGate>;
}

/** The requester's role on the company's team (or at Accountanz), in plain words. */
export const REQUESTER_ROLE: Record<string, string> = {
  bookkeeper: "Bookkeeper",
  finance_manager: "Finance manager",
  reviewer: "Reviewer",
  cfo: "CFO",
  super_admin: "Accountanz admin",
  ops_admin: "Accountanz operations",
};

/** A request's conversation with the team, folded away until opened. */
function RequestThread({ request, open, onToggle }: { request: PortalRequest; open: boolean; onToggle: () => void }) {
  const conv = usePortalRequestConversation(request.id, open);
  const reply = useReplyToRequest();
  const isOpen = request.status === "open";
  const panelId = `conv-${request.id}`;
  const label = request.messages > 0 ? `Conversation (${request.messages})` : isOpen ? "Ask about this request" : "Conversation";
  if (!isOpen && request.messages === 0) return null;
  return (
    <div className="border-t">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panelId} className="hover:bg-muted/40 flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium">
        <MessageSquare className="text-muted-foreground size-4 shrink-0" aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronDown className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id={panelId} className="px-4 pb-4">
          <RequestConversation
            reference={request.reference}
            messages={conv.data?.messages}
            isLoading={conv.isLoading}
            viewer="client"
            canReply={conv.data ? conv.data.can_reply : isOpen}
            closedText={`This request is ${request.status === "cancelled" ? "cancelled" : "done"}, so the conversation is closed. Use Messages to contact your team.`}
            emptyText={`Questions about this request? Write to ${request.assignee_name ?? "your team"} here.`}
            pending={reply.isPending}
            onSend={async (body) => {
              try {
                await reply.mutateAsync({ id: request.id, body });
              } catch (err) {
                void conv.refetch(); // e.g. it was closed meanwhile
                throw err;
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Opens the request named in ?request=ID (links from notifications and emails), then drops it from the address. */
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

function RequestsBody() {
  const q = usePortalRequests();
  const [answering, setAnswering] = useState<PortalRequest | null>(null);
  const [viewing, setViewing] = useState<{ id: number; file_name: string } | null>(null);
  const [talking, setTalking] = useState<Set<number>>(() => new Set());
  const toggle = (id: number) => setTalking((t) => { const n = new Set(t); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  // A linked request: its conversation opens straight away; its card scrolls into view once the list is there.
  const scrollTo = useRef<number | null>(null);
  const openLinked = useCallback((id: number) => {
    scrollTo.current = id;
    setTalking((t) => new Set(t).add(id));
  }, []);
  useEffect(() => {
    const id = scrollTo.current;
    const card = id !== null ? document.getElementById(`request-${id}`) : null;
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "start" });
    scrollTo.current = null;
  }, [talking, q.data]);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Document Requests" description="What your accounting team needs from you." />
      <Card title="Requests" subtitle="Upload a file against a request and your team is told straight away.">
        <ListBody query={q} empty={{ title: "Nothing requested", description: "When your team needs a document, it appears here." }}>
          {(rows) => (
            <ul className="grid gap-4 p-4 sm:p-5">
              {rows.map((r) => {
                const overdue = r.status === "open" && !!r.due_date && r.due_date < today;
                return (
                  <li key={r.id} id={`request-${r.id}`} className="bg-card scroll-mt-20 overflow-hidden rounded-xl border shadow-xs">
                    {/* Header: what's needed, where it stands, and the action */}
                    <div className="bg-muted/40 flex flex-wrap items-center gap-3 border-b px-4 py-3">
                      <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
                      <p className="min-w-0 flex-1 basis-48">
                        <span className="text-muted-foreground block font-mono text-xs">{r.reference}</span>
                        <span className="font-medium">{r.description}</span>
                      </p>
                      {r.status === "open" && (r.priority === "urgent" || r.priority === "high") && <PriorityBadge priority={r.priority} pill />}
                      {r.status === "open" ? (
                        <>
                          <StatusBadge status={overdue ? "rejected" : "pending"} label={overdue ? "Overdue" : "Waiting for you"} />
                          <Button size="sm" onClick={() => setAnswering(r)}><Upload className="size-4" /> Upload</Button>
                        </>
                      ) : r.status === "cancelled" ? (
                        <StatusBadge status="cancelled" label="Cancelled" />
                      ) : (
                        <StatusBadge status="approved" label="Done" />
                      )}
                    </div>

                    {/* Details */}
                    <dl className="grid gap-4 px-4 py-3.5 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:gap-0 sm:divide-x">
                      <div className="min-w-0 sm:pr-5">
                        <dt className="text-muted-foreground text-[11px] tracking-wide uppercase">Requested by</dt>
                        <dd className="mt-1 flex min-w-0 items-center gap-2">
                          {r.requested_by ? (
                            <>
                              <Avatar className="size-6"><AvatarFallback className="bg-secondary text-[10px] font-semibold">{initials(r.requested_by)}</AvatarFallback></Avatar>
                              <span className="min-w-0 truncate">
                                <span className="font-medium">{r.requested_by}</span>
                                {r.requested_by_role && <span className="text-muted-foreground"> · {REQUESTER_ROLE[r.requested_by_role] ?? humanize(r.requested_by_role)}</span>}
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">Your accounting team</span>
                          )}
                        </dd>
                        {r.assignee_name && r.assignee_name !== r.requested_by && (
                          <dd className="text-muted-foreground mt-1 truncate text-xs">Handled by <span className="text-foreground font-medium">{r.assignee_name}</span></dd>
                        )}
                      </div>
                      <div className="min-w-0 sm:px-5">
                        <dt className="text-muted-foreground text-[11px] tracking-wide uppercase">For task</dt>
                        <dd className="mt-1 min-w-0">
                          {r.task ? (
                            <Link href={`/app/progress/${r.task.id}`} className="group inline-flex max-w-full items-center gap-1.5" title="Open this task">
                              <ListChecks className="text-muted-foreground size-4 shrink-0" aria-hidden />
                              <span className="truncate font-medium group-hover:underline">{r.task.title}</span>
                              <span className="text-muted-foreground shrink-0">· {formatPeriod(r.task.period)}</span>
                              <StagePill stage={STAGE_OF[r.task.status]} className="shrink-0" />
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">Not linked to a task</span>
                          )}
                        </dd>
                      </div>
                      <div className="sm:pl-5">
                        <dt className="text-muted-foreground text-[11px] tracking-wide uppercase">Due</dt>
                        <dd className={cn("mt-1 whitespace-nowrap", overdue && "text-destructive font-medium")}>{r.due_date ? formatDate(r.due_date) : "—"}</dd>
                      </div>
                    </dl>

                    {/* Files sent for this request */}
                    <div className="border-t px-4 py-3">
                      <p className="text-muted-foreground mb-2 text-[11px] tracking-wide uppercase">Files sent ({r.documents.length})</p>
                      {r.documents.length === 0 ? (
                        <p className="text-muted-foreground text-sm">{r.status === "open" ? "Nothing sent yet. Use Upload to send the file." : "No files."}</p>
                      ) : (
                        <ul className="divide-y rounded-lg border" aria-label={`Files sent for ${r.description}`}>
                          {r.documents.map((d) => (
                            <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                              <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium">{d.file_name}</span>
                                <span className="text-muted-foreground block text-xs">Sent {formatDate(d.created_at)}</span>
                              </span>
                              <Button size="sm" variant="outline" onClick={() => setViewing(d)} aria-label={`View ${d.file_name}`}><Eye className="size-4" /> View</Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <RequestThread request={r} open={talking.has(r.id)} onToggle={() => toggle(r.id)} />
                  </li>
                );
              })}
            </ul>
          )}
        </ListBody>
      </Card>
      <DocumentViewer
        doc={viewing}
        viewUrl={portalFileUrl.view}
        downloadUrl={portalFileUrl.document}
        onClose={() => setViewing(null)}
      />
      <Suspense fallback={null}>
        <RequestFromLink onOpen={openLinked} />
      </Suspense>
      <UploadDialog open={answering !== null} onOpenChange={(o) => !o && setAnswering(null)} request={answering} />
    </>
  );
}

export function ClientRequests() {
  return <CompanyGate>{() => <RequestsBody />}</CompanyGate>;
}
