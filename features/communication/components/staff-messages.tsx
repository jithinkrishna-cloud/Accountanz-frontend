"use client";

import { ArrowLeft, AtSign, Lock, MessageSquarePlus, Send } from "lucide-react";
import { useState } from "react";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { MentionText, MentionTextarea, mentionIdsIn, taskIdsIn } from "@/components/shared/mention-textarea";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/features/auth/hooks/use-session";
import { useStaffClientOptions } from "@/features/workspace/hooks/use-workspace";
import { applyApiError } from "@/lib/form-errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffPortal } from "@/types/auth";
import { EditMessageButton, MessageEditor } from "@/components/shared/message-edit";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import { useEditMessage, useMentionable, useReply, useTaskRefs, useThread, useThreads } from "../hooks/use-communication";
import type { Thread, ThreadVisibility } from "../types/communication.types";
import { NewThreadDialog } from "./new-thread-dialog";

function ThreadListItem({ thread, active, meId, onSelect }: { thread: Thread; active: boolean; meId?: number; onSelect: () => void }) {
  const waiting = thread.visibility === "client" && thread.last_from_client === 1;
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className={cn("hover:bg-muted/60 w-full border-b px-4 py-3 text-left", active && "bg-muted")}
        aria-current={active ? "true" : undefined}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium">{thread.subject ?? "Conversation"}</p>
          <span className="flex shrink-0 gap-1">
            {!!thread.mentions_me && <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800" title="You're mentioned"><AtSign className="size-3" aria-hidden />you</span>}
            {waiting && <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-medium">Needs reply</span>}
          </span>
        </div>
        <p className="text-muted-foreground truncate text-xs">{thread.client_name}{thread.visibility === "internal" ? " · internal" : ""}</p>
        <p className="text-muted-foreground mt-1 line-clamp-1 text-xs">
          {thread.last_author_id && thread.last_author_id === meId ? "You: " : thread.last_author ? `${thread.last_author}: ` : ""}{thread.last_body}
        </p>
      </button>
    </li>
  );
}

function Conversation({ portal, threadId, onBack }: { portal: StaffPortal; threadId: number; onBack: () => void }) {
  const { data: t, isLoading, error, refetch } = useThread(portal, threadId);
  const reply = useReply(portal, threadId);
  const edit = useEditMessage(portal, threadId);
  const meId = useSession().data?.id;
  const [editingId, setEditingId] = useState<number | null>(null);
  const mentionable = useMentionable(portal, t?.client_id ?? null, t?.visibility ?? "client");
  const people = mentionable.data ?? [];
  const taskRefs = useTaskRefs(portal, t?.client_id ?? null, t?.visibility ?? "client");
  const tasks = taskRefs.data ?? [];
  // A #task chip opens that task's panel right here.
  const [openTask, setOpenTask] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return setErr("Write a message");
    try {
      await reply.mutateAsync({ body: body.trim(), mentions: mentionIdsIn(body, people), tasks: taskIdsIn(body, tasks) });
      setBody("");
      setErr(null);
    } catch (e2) {
      setErr(applyApiError(e2));
    }
  };

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (isLoading || !t) return <div className="space-y-3 p-5"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24 w-full" /></div>;

  const internal = t.visibility === "internal";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start gap-2 border-b px-5 py-4">
        <Button variant="ghost" size="icon" className="-ml-2 size-8 lg:hidden" onClick={onBack} aria-label="Back to conversations"><ArrowLeft className="size-4" /></Button>
        <div className="min-w-0">
          <h2 className="truncate font-medium">{t.subject ?? "Conversation"}</h2>
          <p className="text-muted-foreground flex items-center gap-1 text-xs">
            {t.client_name} · {internal ? <><Lock className="size-3" aria-hidden /> Internal: staff only</> : "Shared with the client"}
          </p>
        </div>
      </header>
      <ol className="flex-1 space-y-3 overflow-y-auto p-5" aria-label="Messages">
        {t.items.map((m) => {
          const mine = !!meId && m.author_id === meId;
          const editing = editingId === m.id;
          const onDark = !m.from_client && !internal;
          return (
            <li key={m.id} className={cn("flex", m.from_client ? "justify-start" : "justify-end")}>
              <div className={cn("max-w-[85%] rounded-xl px-4 py-2.5 text-sm", editing && "w-full", m.from_client ? "bg-muted" : internal ? "bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-50" : "bg-primary text-primary-foreground")}>
                <p className="text-xs font-medium opacity-80">{m.author ?? "Former user"}{m.from_client ? " · client" : ""}</p>
                {editing ? (
                  <div className="mt-1">
                    <MessageEditor
                      initial={m.body}
                      people={people}
                      tasks={tasks}
                      initialTasks={m.tasks}
                      pending={edit.isPending}
                      onSave={(text, mentions, taskIds) => edit.mutateAsync({ messageId: m.id, body: text, mentions, tasks: taskIds })}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                ) : (
                  <p className="mt-0.5 whitespace-pre-wrap break-words">
                    <MentionText body={m.body} mentions={m.mentions} tasks={m.tasks} taskAction={(task) => ({ onClick: () => setOpenTask(task.id) })} onDark={onDark} />
                  </p>
                )}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px]">
                  <span className="opacity-70">{formatDate(m.created_at, true)}{m.edited_at && <span title={`Edited ${formatDate(m.edited_at, true)}`}> · edited</span>}</span>
                  {mine && !editing && <EditMessageButton secondsLeft={m.edit_seconds_left} onEdit={() => setEditingId(m.id)} onDark={onDark} />}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <form onSubmit={send} className="border-t p-4" noValidate>
        <label htmlFor="reply" className="sr-only">Reply</label>
        <MentionTextarea
          id="reply"
          rows={3}
          value={body}
          onChange={setBody}
          people={people}
          tasks={tasks}
          placeholder={`${internal ? "Add an internal note…" : "Reply to the client…"} Type @ to mention someone or # to link a task.`}
          aria-invalid={!!err}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-destructive text-xs">{err}</p>
          <SubmitButton size="sm" pending={reply.isPending}><Send className="size-4" /> {internal ? "Post note" : "Send reply"}</SubmitButton>
        </div>
      </form>
      <TaskDetailSheet portal={portal} taskId={openTask} onClose={() => setOpenTask(null)} />
    </div>
  );
}

/** `clientId` fixes the list to one client (the client workspace tab): no page header or client filter then. */
export function StaffMessages({ portal, clientId: fixedClient }: { portal: StaffPortal; clientId?: string }) {
  const clients = useStaffClientOptions(portal);
  const { data: me } = useSession();
  /** Client / internal conversations, or every conversation where I'm @mentioned. */
  const [tab, setTab] = useState<ThreadVisibility | "mentions">("client");
  const visibility: ThreadVisibility = tab === "internal" ? "internal" : "client";
  const [chosenClient, setClientId] = useState<string>();
  const clientId = fixedClient ?? chosenClient;
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  const threads = useThreads(portal, tab === "mentions" ? { mentioned: "1", client_id: clientId, page } : { visibility: tab, client_id: clientId, page });
  const data = threads.data;

  return (
    <>
      {fixedClient ? (
        <div className="mb-4 flex justify-end"><Button onClick={() => setComposing(true)}><MessageSquarePlus className="size-4" /> New conversation</Button></div>
      ) : (
        <PageHeader
          title="Messages"
          description="Conversations with clients, and internal discussion about them."
          actions={<Button onClick={() => setComposing(true)}><MessageSquarePlus className="size-4" /> New conversation</Button>}
        />
      )}
      <div className="bg-card grid min-h-[32rem] overflow-hidden rounded-xl border shadow-xs lg:grid-cols-[22rem_1fr]">
        <aside className={cn("flex min-h-0 flex-col border-r", selected !== null && "hidden lg:flex")}>
          <div className="space-y-3 border-b p-3">
            <div role="tablist" aria-label="Conversation type" className="bg-muted grid grid-cols-3 rounded-lg p-1 text-sm">
              {(["client", "internal", "mentions"] as const).map((v) => (
                <button
                  key={v}
                  role="tab"
                  type="button"
                  aria-selected={tab === v}
                  onClick={() => { setTab(v); setPage(1); setSelected(null); }}
                  className={cn("inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 font-medium", tab === v ? "bg-card shadow-xs" : "text-muted-foreground")}
                >
                  {v === "client" ? "Client" : v === "internal" ? "Internal" : <><AtSign className="size-3.5" aria-hidden />Mentions</>}
                </button>
              ))}
            </div>
            {!fixedClient && <FilterSelect allLabel="All clients" value={clientId} onChange={(v) => { setClientId(v); setPage(1); }} options={clients.data ?? []} className="w-full" />}
          </div>
          {threads.error ? (
            <ErrorState error={threads.error} onRetry={() => void threads.refetch()} />
          ) : threads.isLoading ? (
            <div className="space-y-2 p-4"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>
          ) : !data?.items.length ? (
            <EmptyState
              title={tab === "mentions" ? "No mentions yet" : tab === "client" ? "No client conversations" : "No internal discussions"}
              description={tab === "mentions" ? "Conversations where someone @mentions you appear here." : "Start one with New conversation."}
            />
          ) : (
            <>
              <ul className="flex-1 overflow-y-auto">
                {data.items.map((t) => <ThreadListItem key={t.id} thread={t} active={t.id === selected} meId={me?.id} onSelect={() => setSelected(t.id)} />)}
              </ul>
              {data.total > data.pageSize && (
                <div className="flex justify-between border-t p-2">
                  <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <Button variant="ghost" size="sm" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              )}
            </>
          )}
        </aside>
        <div className={cn("min-h-0", selected === null && "hidden lg:block")}>
          {selected !== null ? (
            <Conversation key={selected} portal={portal} threadId={selected} onBack={() => setSelected(null)} />
          ) : (
            <EmptyState title="Choose a conversation" description="Pick one on the left, or start a new one." className="h-full" />
          )}
        </div>
      </div>
      <NewThreadDialog portal={portal} clientId={fixedClient ? Number(fixedClient) : undefined} visibility={visibility} open={composing} onOpenChange={setComposing} onCreated={(id) => setSelected(id)} />
    </>
  );
}
