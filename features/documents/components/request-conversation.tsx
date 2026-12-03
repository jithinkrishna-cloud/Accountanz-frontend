"use client";

import { Lock, MessageSquare, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { applyApiError } from "@/lib/form-errors";
import { formatIstDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RequestMessage } from "../types/document.types";

const MAX = 5000;

/**
 * A request's conversation, shared by the staff sheet and the client's request card. The viewer's own side sits on
 * the right. Closed requests keep the history but have no reply box.
 */
export function RequestConversation({
  reference,
  messages,
  isLoading,
  viewer,
  canReply,
  closedText,
  onSend,
  pending,
  emptyText,
}: {
  reference: string;
  messages: RequestMessage[] | undefined;
  isLoading?: boolean;
  /** Whose side is "ours". */
  viewer: "staff" | "client";
  canReply: boolean;
  closedText: string;
  onSend: (body: string) => Promise<unknown>;
  pending: boolean;
  emptyText: string;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const endRef = useRef<HTMLLIElement>(null);
  const count = messages?.length ?? 0;
  useEffect(() => {
    if (count) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return setError("Write a message");
    if (text.length > MAX) return setError(`Keep messages under ${MAX} characters`);
    setError(undefined);
    try {
      await onSend(text);
      setBody("");
    } catch (err) {
      // Field errors show under the box; anything else (e.g. the request was just closed) is a toast.
      applyApiError<{ body: string }>(err, (_field, { message }) => setError(message), ["body"]);
    }
  };
  const id = `reply-${reference}`;

  return (
    <div className="grid gap-3">
      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading the conversation…</p>
      ) : count === 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <MessageSquare className="size-4 shrink-0" aria-hidden /> {emptyText}
        </p>
      ) : (
        <ol className="grid max-h-96 gap-2.5 overflow-y-auto pr-1" aria-label={`Conversation on ${reference}`}>
          {messages!.map((m, i) => {
            const ours = viewer === "client" ? m.from_client === 1 : m.from_client === 0;
            return (
              <li key={m.id} ref={i === count - 1 ? endRef : undefined} className={cn("max-w-[85%]", ours && "ml-auto")}>
                <div className={cn("rounded-xl px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap", ours ? "bg-primary text-primary-foreground" : "bg-muted")}>{m.body}</div>
                <p className={cn("text-muted-foreground mt-1 text-[11px]", ours && "text-right")}>
                  {m.author ?? "Former user"}
                  {viewer === "staff" && m.from_client === 1 && " (client)"} · {formatIstDateTime(m.created_at)}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {canReply ? (
        <form onSubmit={(e) => void send(e)} className="grid gap-2" noValidate>
          <label htmlFor={id} className="sr-only">
            Reply on {reference}
          </label>
          <Textarea
            id={id}
            rows={2}
            value={body}
            maxLength={MAX}
            placeholder="Write a reply…"
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => {
              setBody(e.target.value);
              if (error) setError(undefined);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void send(e);
            }}
          />
          <div className="flex items-center justify-between gap-3">
            {error ? (
              <p id={`${id}-error`} className="text-destructive text-sm" role="alert">
                {error}
              </p>
            ) : (
              <p className="text-muted-foreground hidden text-xs sm:block">Ctrl + Enter to send</p>
            )}
            <Button type="submit" size="sm" disabled={pending} className="ml-auto">
              <Send className="size-4" /> {pending ? "Sending…" : "Send"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-muted-foreground bg-muted/50 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {closedText}
        </p>
      )}
    </div>
  );
}
