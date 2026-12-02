"use client";

import { Link2, Video } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useMyMeetingLink, useSaveMyMeetingLink } from "../hooks/use-meetings";

const OPTIONS = [
  { value: "video", label: "Accountanz video", description: "Meet in the built-in video room. Nothing to set up.", icon: Video },
  { value: "own", label: "My own link", description: "Google Meet, Zoom or Teams.", icon: Link2 },
] as const;

/**
 * The user's default meeting link, used for every meeting they request or schedule (they can still change it per meeting).
 * Works in every portal; `onSaved` lets a dialog close itself.
 */
export function MeetingLinkSetting({ onSaved }: { onSaved?: () => void }) {
  const q = useMyMeetingLink();
  if (q.isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;
  return <MeetingLinkForm saved={q.data ?? null} onSaved={onSaved} />;
}

function MeetingLinkForm({ saved, onSaved }: { saved: string | null; onSaved?: () => void }) {
  const save = useSaveMyMeetingLink();
  const [choice, setChoice] = useState<"video" | "own">(saved ? "own" : "video");
  const [link, setLink] = useState(saved ?? "");
  const [error, setError] = useState("");
  const dirty = (choice === "own" ? link.trim() || null : null) !== saved || (choice === "own" && !saved);
  const reset = () => {
    setChoice(saved ? "own" : "video");
    setLink(saved ?? "");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = choice === "own" ? link.trim() : null;
    if (choice === "own" && !/^https?:\/\/\S+\.\S+/i.test(value ?? "")) return setError("Enter a web link (https://…)");
    setError("");
    try {
      const r = await save.mutateAsync(value);
      // Match the form to what was stored, so Save hides again.
      setLink(r.default_meeting_link ?? "");
      setChoice(r.default_meeting_link ? "own" : "video");
      toast.success(value ? "Your meetings will use this link" : "Your meetings will use Accountanz video");
      onSaved?.();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.default_meeting_link) setError(err.fieldErrors.default_meeting_link[0] ?? err.message);
      else toast.error(err instanceof ApiError ? err.message : "Couldn't save your meeting link");
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div role="radiogroup" aria-label="Default meeting link" className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map(({ value, label, description, icon: Icon }) => {
          const active = choice === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setChoice(value)}
              className={cn(
                "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                active ? "border-primary bg-primary/5 ring-primary/30 ring-1" : "hover:bg-accent/60",
              )}
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="text-muted-foreground block text-xs">{description}</span>
              </span>
            </button>
          );
        })}
      </div>
      {choice === "own" && (
        <FormField id="default-meeting-link" label="Your meeting link" hint="Your personal room link, e.g. https://meet.google.com/abc-defg-hij" error={error || undefined}>
          <Input
            id="default-meeting-link"
            type="url"
            inputMode="url"
            placeholder="https://meet.google.com/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            aria-invalid={!!error}
            maxLength={500}
            autoFocus={!saved}
          />
        </FormField>
      )}
      <p className="text-muted-foreground text-xs">This is filled in for every meeting you request or schedule. You can still change it for a single meeting.</p>
      {/* Save / Cancel only once something differs from what's saved (stays up while saving). */}
      {(dirty || save.isPending) && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={reset} disabled={save.isPending}>Cancel</Button>
          <SubmitButton pending={save.isPending}>Save</SubmitButton>
        </div>
      )}
    </form>
  );
}
