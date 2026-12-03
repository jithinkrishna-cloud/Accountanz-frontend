import { api } from "@/lib/api-client";

export type NotificationCategory = "task" | "review" | "document" | "message" | "compliance" | "meeting" | "billing" | "admin";

export interface InboxItem {
  id: number;
  category: NotificationCategory;
  title: string;
  body: string | null;
  /** A path in the signed-in user's own portal; null = nothing to open. */
  link: string | null;
  client_id: number | null;
  read_at: string | null;
  /** UTC, "YYYY-MM-DD HH:MM:SS". */
  created_at: string;
}

export interface InboxPage {
  items: InboxItem[];
  /** Pass as `before` for the next (older) page; null = no more. */
  nextBefore: number | null;
}

/** The signed-in user's own notifications (the bell); the same endpoints in every portal. */
export const inboxService = {
  list: (before?: number) => api<InboxPage>(`/me/notifications${before ? `?before=${before}` : ""}`),
  unreadCount: () => api<{ count: number }>("/me/notifications/unread-count"),
  markRead: (id: number) => api<void>(`/me/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () => api<void>("/me/notifications/read-all", { method: "POST" }),
};
