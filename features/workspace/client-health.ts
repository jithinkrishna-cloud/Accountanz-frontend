import type { MyClient } from "./types/workspace.types";

/** Health: needs attention when something is late or waiting on this accountant; the reasons say what. */
export function health(c: MyClient) {
  const n = (v: unknown) => Number(v ?? 0);
  const reasons = [
    n(c.overdue_tasks) > 0 && `${n(c.overdue_tasks)} overdue`,
    n(c.my_returned) > 0 && `${n(c.my_returned)} returned to you`,
    n(c.awaiting_reply) > 0 && `${n(c.awaiting_reply)} ${n(c.awaiting_reply) === 1 ? "message" : "messages"} to reply`,
  ].filter(Boolean) as string[];
  return { attention: reasons.length > 0, reasons };
}
