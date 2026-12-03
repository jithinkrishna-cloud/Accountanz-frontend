"use client";

import { FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { PriorityBadge } from "@/components/shared/priority";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { applyApiError } from "@/lib/form-errors";
import { formatDate, formatPeriod } from "@/lib/format";
import type { StaffPortal } from "@/types/auth";
import { useDocumentRequest, useReplyToRequest, useSetRequestAssignee } from "../hooks/use-documents";
import type { DocumentRequestDetail } from "../types/document.types";
import { RequestConversation } from "./request-conversation";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-[11px] tracking-wide uppercase">{label}</dt>
      <dd className="mt-1 min-w-0 text-sm">{children}</dd>
    </div>
  );
}

function AssigneeField({ portal, request }: { portal: StaffPortal; request: DocumentRequestDetail }) {
  const set = useSetRequestAssignee(portal);
  if (!request.can_assign) return <span className={request.assignee_name ? "font-medium" : "text-muted-foreground"}>{request.assignee_name ?? "Unassigned"}</span>;
  const change = (v: string) => {
    const person = request.assignees.find((a) => String(a.id) === v);
    void set.mutateAsync({ id: request.id, assigneeId: Number(v) }).then(
      () => toast.success(`${request.reference} assigned to ${person?.full_name ?? "them"}`),
      (err: unknown) => applyApiError(err),
    );
  };
  return (
    <Select value={request.assignee_id ? String(request.assignee_id) : undefined} onValueChange={change} disabled={set.isPending}>
      <SelectTrigger size="sm" className="w-full max-w-64" aria-label={`Assignee of ${request.reference}`}>
        <SelectValue placeholder="Unassigned" />
      </SelectTrigger>
      <SelectContent>
        {/* Someone who has left the client's team still shows until the request is reassigned. */}
        {request.assignee_id && !request.assignees.some((a) => a.id === request.assignee_id) && (
          <SelectItem value={String(request.assignee_id)} disabled>
            {request.assignee_name ?? "Former assignee"} <span className="text-muted-foreground">· not on this client now</span>
          </SelectItem>
        )}
        {request.assignees.map((a) => (
          <SelectItem key={a.id} value={String(a.id)}>
            {a.full_name} <span className="text-muted-foreground">· {a.role}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A client request as staff see it: details, who handles it, and the conversation with the client. */
export function RequestSheet({
  portal,
  requestId,
  onClose,
  onOpenFolder,
}: {
  portal: StaffPortal;
  requestId: number | null;
  onClose: () => void;
  onOpenFolder?: (folderId: number, clientId: number) => void;
}) {
  const q = useDocumentRequest(portal, requestId);
  const reply = useReplyToRequest(portal);
  const r = q.data;

  return (
    <Sheet open={requestId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="gap-1 border-b px-6 py-5">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <span className="text-muted-foreground font-mono text-xs">{r?.reference ?? "Request"}</span>
            {r && <StatusBadge status={r.status} />}
            {r && r.status === "open" && (r.priority === "urgent" || r.priority === "high") && <PriorityBadge priority={r.priority} pill />}
          </div>
          <SheetTitle className="text-lg">{r?.description ?? (q.isError ? "Request not found" : "Loading…")}</SheetTitle>
          <SheetDescription>{r ? r.client_name : q.isError ? "It may have been removed, or you no longer have access to this client." : " "}</SheetDescription>
        </SheetHeader>

        {r && (
          <div className="grid gap-6 px-6 py-5">
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
              <div className="col-span-2">
                <Detail label="Assigned to">
                  <AssigneeField portal={portal} request={r} />
                </Detail>
              </div>
              <Detail label="Due">{r.due_date ? formatDate(r.due_date) : "—"}</Detail>
              <Detail label="Period">{r.period ? formatPeriod(r.period) : "—"}</Detail>
              <Detail label="Task">
                <span className={r.task_title ? "" : "text-muted-foreground"}>{r.task_title ?? "Not linked to a task"}</span>
              </Detail>
              <Detail label="Asked by">
                <span className="text-muted-foreground break-all">{r.requested_by_email ?? "—"}</span>
              </Detail>
              {onOpenFolder && r.folder_id !== null && (
                <div className="col-span-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onOpenFolder(r.folder_id!, r.client_id);
                      onClose();
                    }}
                  >
                    <FolderOpen className="size-4" /> Open the request&apos;s folder
                  </Button>
                </div>
              )}
            </dl>

            <section aria-labelledby="req-conv-title" className="grid gap-3 border-t pt-5">
              <div>
                <h3 id="req-conv-title" className="font-medium">
                  Conversation
                </h3>
                <p className="text-muted-foreground text-xs">The client sees these messages on the request. Use Messages for anything not about this request.</p>
              </div>
              <RequestConversation
                reference={r.reference}
                messages={r.messages}
                viewer="staff"
                canReply={r.can_reply}
                closedText={`${r.reference} is ${r.status}, so this conversation is closed. Use Messages to follow up with the client.`}
                emptyText="No messages yet. Ask the client anything about this request here."
                pending={reply.isPending}
                onSend={async (body) => {
                  try {
                    await reply.mutateAsync({ id: r.id, body });
                  } catch (err) {
                    void q.refetch(); // e.g. it was closed meanwhile
                    throw err;
                  }
                }}
              />
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
