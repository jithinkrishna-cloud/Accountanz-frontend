"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { applyApiError } from "@/lib/form-errors";
import { formatIstDateTime } from "@/lib/format";

interface Job {
  id: number;
  job_key: string;
  label: string;
  recurring_seconds: number | null;
  run_at: string;
  status: "pending" | "running" | "succeeded" | "failed" | "dead";
  health: "ok" | "failing" | "late" | "dead";
  locked_by: string | null;
  last_started_at: string | null;
  last_success_at: string | null;
  last_duration_ms: number | null;
  consecutive_failures: number;
  last_error: string | null;
  last_error_at: string | null;
}

const KEY = ["admin", "jobs"] as const;

const every = (s: number | null) => {
  if (s === null) return "Once";
  if (s % 86_400 === 0) return s === 86_400 ? "Daily" : `Every ${s / 86_400} days`;
  if (s % 3600 === 0) return s === 3600 ? "Hourly" : `Every ${s / 3600} h`;
  if (s % 60 === 0) return s === 60 ? "Every minute" : `Every ${s / 60} min`;
  return `Every ${s} s`;
};
const duration = (ms: number | null) => (ms === null ? "" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

function Health({ job }: { job: Job }) {
  if (job.status === "running") return <StatusBadge status="in_progress" label="Running" />;
  if (job.health === "dead") return <StatusBadge status="rejected" label="Stopped (out of retries)" />;
  if (job.health === "failing") return <StatusBadge status="rejected" label={`Failing (${job.consecutive_failures}×)`} />;
  if (job.health === "late") return <StatusBadge status="pending" label="Late" />;
  return <StatusBadge status="approved" label="OK" />;
}

function RunNow({ job }: { job: Job }) {
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: () => api(`/admin/jobs/${encodeURIComponent(job.job_key)}/run`, { method: "POST" }),
    onSuccess: () => {
      toast.success(`${job.label}: will run within a few seconds`);
      setTimeout(() => void qc.invalidateQueries({ queryKey: KEY }), 3000);
    },
    onError: (err) => applyApiError(err),
  });
  if (job.recurring_seconds === null || job.status === "running") return null;
  return (
    <Button size="sm" variant="ghost" disabled={run.isPending} onClick={() => run.mutate()} aria-label={`Run now: ${job.label}`}>
      <Play className="size-3.5" /> Run now
    </Button>
  );
}

const columns: Column<Job>[] = [
  {
    key: "job",
    header: "Job",
    cell: (j) => (
      <div className="w-64 min-w-0 whitespace-normal">
        <p className="font-medium">{j.label}</p>
        <p className="text-muted-foreground font-mono text-xs">{j.job_key} · {every(j.recurring_seconds)}</p>
      </div>
    ),
  },
  { key: "health", header: "Status", cell: (j) => <Health job={j} /> },
  {
    key: "last",
    header: "Last run",
    cell: (j) => (
      <div className="whitespace-nowrap tabular-nums">
        <p>{formatIstDateTime(j.last_started_at)}</p>
        {j.last_duration_ms !== null && <p className="text-muted-foreground text-xs">took {duration(j.last_duration_ms)}</p>}
      </div>
    ),
  },
  { key: "success", header: "Last success", hideOnMobile: true, cell: (j) => <span className="whitespace-nowrap tabular-nums">{formatIstDateTime(j.last_success_at)}</span> },
  {
    key: "next",
    header: "Next run",
    hideOnMobile: true,
    cell: (j) => (
      <div className="whitespace-nowrap tabular-nums">
        <p>{j.status === "dead" ? "—" : formatIstDateTime(j.run_at)}</p>
        {j.status === "running" && j.locked_by && <p className="text-muted-foreground text-xs">on {j.locked_by}</p>}
      </div>
    ),
  },
  {
    key: "error",
    header: "Last error",
    hideOnMobile: true,
    cell: (j) =>
      j.last_error ? (
        <div className="max-w-80 min-w-0">
          <p className={j.consecutive_failures > 0 ? "text-destructive line-clamp-2 text-sm" : "text-muted-foreground line-clamp-2 text-sm"} title={j.last_error}>
            {j.last_error}
          </p>
          <p className="text-muted-foreground text-xs">{formatIstDateTime(j.last_error_at)}{j.consecutive_failures === 0 && " · recovered since"}</p>
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  { key: "actions", header: "", cell: (j) => <div className="flex justify-end"><RunNow job={j} /></div> },
];

/** Admins: every background job, whether it's healthy, when it last ran and succeeded, and its last error. */
export function BackgroundJobs() {
  const q = useQuery({ queryKey: KEY, queryFn: () => api<{ items: Job[] }>("/admin/jobs"), refetchInterval: 15_000 });
  const items = q.data?.items;
  const problems = items?.filter((j) => j.health !== "ok").length ?? 0;
  return (
    <>
      <PageHeader
        title="Background Jobs"
        description="Reminders, clean-ups and queues that run on their own. Each runs on one server at a time; times are IST."
      />
      <div className="bg-card rounded-xl border shadow-xs">
        {items && (
          <p className={problems ? "text-destructive border-b px-4 py-2.5 text-sm" : "text-muted-foreground border-b px-4 py-2.5 text-sm"} aria-live="polite">
            {problems ? `${problems} job${problems === 1 ? " needs" : "s need"} attention.` : "All jobs are running normally."} Refreshes every 15 seconds.
          </p>
        )}
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(j) => j.id}
          isLoading={q.isLoading}
          error={q.error}
          onRetry={() => void q.refetch()}
          empty={{ title: "No background jobs yet", description: "They appear once the server has started." }}
        />
      </div>
    </>
  );
}
