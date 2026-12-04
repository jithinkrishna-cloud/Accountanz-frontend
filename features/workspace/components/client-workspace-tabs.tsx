"use client";

import { Archive, SquareKanban } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";
import { StaffMeetings } from "@/features/communication/components/staff-meetings";
import { StaffMessages } from "@/features/communication/components/staff-messages";
import { StaffFolderExplorer } from "@/features/documents/components/staff-folder-explorer";
import { useSpaces } from "@/features/projects/hooks/use-projects";
import { TaskList } from "@/features/tasks/components/task-list";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The tabs of one client's workspace (/team/clients/:id?tab=…). Each tab is the existing screen for that kind of
 * record, fixed to this client: same records, same APIs and the same permission rules as the main pages.
 */
export const CLIENT_TABS = [
  { key: "overview", label: "Overview" },
  { key: "tasks", label: "Tasks" },
  { key: "documents", label: "Documents" },
  { key: "messages", label: "Messages" },
  { key: "meetings", label: "Meetings" },
  { key: "workspace", label: "Workspace" },
] as const;
export type ClientTab = (typeof CLIENT_TABS)[number]["key"];

export const isClientTab = (v: string | null): v is ClientTab => CLIENT_TABS.some((t) => t.key === v);

export function ClientTabBar({ value, onChange }: { value: ClientTab; onChange: (t: ClientTab) => void }) {
  return (
    <div role="tablist" aria-label="Client workspace" className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b">
      {CLIENT_TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm transition-colors",
            value === t.key ? "border-primary text-foreground font-medium" : "text-muted-foreground hover:text-foreground border-transparent",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Files for this client, with the same privacy rules as the Documents page (private client files stay hidden). */
function DocumentsTab({ clientId }: { clientId: number }) {
  const [folder, setFolder] = useState<number | null>(null);
  return <StaffFolderExplorer portal="team" clientId={clientId} current={folder} onOpen={setFolder} />;
}

/** This client's Workspace spaces that you belong to; each opens the space itself. */
function WorkspaceTab({ clientId }: { clientId: number }) {
  const spaces = useSpaces({ client_id: clientId });
  const archived = useSpaces({ client_id: clientId, archived: true });
  if (spaces.error) return <ErrorState error={spaces.error} onRetry={() => void spaces.refetch()} />;
  if (spaces.isLoading) return <div className="space-y-2"><Skeleton className="h-16 w-full rounded-xl" /><Skeleton className="h-16 w-full rounded-xl" /></div>;
  const rows = [...(spaces.data ?? []), ...(archived.data ?? []).filter((a) => !(spaces.data ?? []).some((s) => s.id === a.id))];
  if (!rows.length) {
    return (
      <div className="bg-card rounded-xl border">
        <EmptyState title="No spaces for this client" description="You'll see this client's Workspace spaces here once you're a member of one." />
      </div>
    );
  }
  return (
    <ul className="bg-card divide-y rounded-xl border shadow-xs">
      {rows.map((s) => (
        <li key={s.id}>
          <Link href={`/projects/${s.space_key}/board`} className="hover:bg-muted/40 flex items-center gap-3 px-5 py-3.5">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold">{s.space_key}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name}</span>
              <span className="text-muted-foreground block truncate text-xs">
                {humanize(s.template)} · {s.item_count} {Number(s.item_count) === 1 ? "item" : "items"} · {s.member_count} {Number(s.member_count) === 1 ? "member" : "members"}
                {s.my_role ? ` · You: ${humanize(s.my_role)}` : ""}
              </span>
            </span>
            {s.archived_at ? (
              <span className="text-muted-foreground inline-flex items-center gap-1 text-xs"><Archive className="size-3.5" aria-hidden /> Archived</span>
            ) : (
              <SquareKanban className="text-muted-foreground size-4" aria-hidden />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Every tab except Overview (which the client page renders itself). */
export function ClientTabBody({ tab, clientId }: { tab: Exclude<ClientTab, "overview">; clientId: number }) {
  switch (tab) {
    case "tasks":
      return <TaskList portal="team" clientId={clientId} />;
    case "documents":
      return <DocumentsTab clientId={clientId} />;
    case "messages":
      return <StaffMessages portal="team" clientId={String(clientId)} />;
    case "meetings":
      return <StaffMeetings portal="team" clientId={String(clientId)} />;
    case "workspace":
      return <WorkspaceTab clientId={clientId} />;
  }
}
