"use client";

import { Link2, Unlink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { applyApiError } from "@/lib/form-errors";
import { useAdminJournlConnect, useAdminJournlConnection, useAdminJournlDisconnect } from "../use-journl";
import type { JournlConnection } from "../types";

/** Connection times come from the API as ISO UTC; shown in the viewer's timezone. */
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "—");

/** Admin client page: JournL link status, with connect and disconnect. */
export function JournlConnectionPanel({ clientId }: { clientId: number }) {
  const { data: connection, isLoading, isError } = useAdminJournlConnection(clientId);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  if (isLoading) return <Skeleton className="h-16 w-full" />;
  if (isError) return <p className="text-destructive text-sm">Couldn&apos;t load the JournL connection.</p>;

  const active = connection && connection.status !== "disconnected";

  return (
    <div className="space-y-3">
      {connection ? <ConnectionSummary connection={connection} /> : (
        <p className="text-muted-foreground text-sm">Not connected. Connect this client&apos;s JournL company so Accountanz can read its books.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {connection?.status !== "connected" && (
          <Button size="sm" onClick={() => setConnecting(true)}>
            <Link2 className="size-4" aria-hidden />
            {connection ? "Reconnect JournL" : "Connect JournL"}
          </Button>
        )}
        {active && (
          <Button size="sm" variant="outline" onClick={() => setDisconnecting(true)}>
            <Unlink className="size-4" aria-hidden />
            Disconnect
          </Button>
        )}
      </div>
      {connecting && <ConnectDialog clientId={clientId} onClose={() => setConnecting(false)} />}
      {disconnecting && connection && (
        <DisconnectDialog clientId={clientId} companyName={connection.companyName} onClose={() => setDisconnecting(false)} />
      )}
    </div>
  );
}

function ConnectionSummary({ connection: c }: { connection: JournlConnection }) {
  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{c.companyName}</span>
        {c.status === "connected" && <Badge className="bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">Connected</Badge>}
        {c.status === "needs_reconnect" && <Badge variant="destructive">Access ended</Badge>}
        {c.status === "disconnected" && <Badge variant="secondary">Disconnected</Badge>}
      </div>
      {c.companyGstin && <p className="text-muted-foreground">GSTIN {c.companyGstin}</p>}
      {c.status !== "disconnected" && (
        <p className="text-muted-foreground">
          Connected {when(c.connectedAt)} {c.connectedVia === "client_portal" ? "by the client" : "by staff"}
        </p>
      )}
      {c.status === "needs_reconnect" && (
        <p className="text-destructive">JournL access ended. Ask the company owner to create a new connection code for Accountanz in JournL.</p>
      )}
      {c.status === "disconnected" && (
        <p className="text-muted-foreground">
          Disconnected on {day(c.disconnectedAt)}. Figures read so far are kept read-only and deleted on {day(c.purgeOn)}.
        </p>
      )}
    </div>
  );
}

function ConnectDialog({ clientId, onClose }: { clientId: number; onClose: () => void }) {
  const connect = useAdminJournlConnect(clientId);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6) {
      setError("Paste the connection code from JournL");
      return;
    }
    setError(null);
    try {
      const view = await connect.mutateAsync(code.trim());
      toast.success(`Connected to ${view.companyName} in JournL`);
      onClose();
    } catch (err) {
      // The server's message says why (expired, used, other app, several companies…), so show it in full here.
      if (err instanceof ApiError && err.status < 500 && err.status !== 0) setError(err.message);
      else applyApiError(err);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Connect JournL</DialogTitle>
            <DialogDescription>
              In JournL, open System → Integrations, choose Accountanz under &ldquo;Connect an app&rdquo; and create a connection code
              for this client&apos;s company. Paste it here. Codes work once and last 10 minutes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="journl-code">Connection code</Label>
            <Input
              id="journl-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="BPC-XXXXX-XXXXX-XXXXX-XXXXX"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "journl-code-error" : undefined}
              className="font-mono"
            />
            {error && (
              <p id="journl-code-error" className="text-destructive text-sm">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pending={connect.isPending}>Connect</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DisconnectDialog({ clientId, companyName, onClose }: { clientId: number; companyName: string; onClose: () => void }) {
  const disconnect = useAdminJournlDisconnect(clientId);
  const confirm = async () => {
    try {
      await disconnect.mutateAsync();
      toast.success("JournL disconnected");
      onClose();
    } catch (err) {
      applyApiError(err);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Disconnect {companyName}?</DialogTitle>
          <DialogDescription>
            Accountanz stops reading this company&apos;s books and its access in JournL is revoked. Figures read so far stay read-only for 90
            days. Reconnecting needs a new code from the company owner.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton variant="destructive" pending={disconnect.isPending} onClick={() => void confirm()}>
            Disconnect
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
