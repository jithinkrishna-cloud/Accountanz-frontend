"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { inboxService, type InboxPage } from "../services/inbox-service";

const KEY = ["me", "notifications"] as const;
const COUNT_KEY = [...KEY, "unread-count"] as const;
const LIST_KEY = [...KEY, "list"] as const;

/** Unread count for the badge: refreshed every minute while the tab is open. */
export function useUnreadCount() {
  return useQuery({
    queryKey: COUNT_KEY,
    queryFn: async () => (await inboxService.unreadCount()).count,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/** The list, newest first, a page at a time; only fetched while the bell is open. */
export function useInbox(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: LIST_KEY,
    queryFn: ({ pageParam }) => inboxService.list(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled,
    staleTime: 0,
  });
}

/** Marks one read (or all, with no id); updates the list and badge straight away, then re-checks with the server. */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id?: number) => (id ? inboxService.markRead(id) : inboxService.markAllRead()),
    onMutate: async (id?: number) => {
      await qc.cancelQueries({ queryKey: KEY });
      const now = new Date().toISOString().slice(0, 19).replace("T", " ");
      let changed = 0;
      qc.setQueryData<InfiniteData<InboxPage>>(LIST_KEY, (data) =>
        data && {
          ...data,
          pages: data.pages.map((p) => ({
            ...p,
            items: p.items.map((n) => {
              if (n.read_at || (id && n.id !== id)) return n;
              changed++;
              return { ...n, read_at: now };
            }),
          })),
        },
      );
      qc.setQueryData<number>(COUNT_KEY, (c) => (id ? Math.max(0, (c ?? 0) - (changed ? 1 : 0)) : 0));
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}
