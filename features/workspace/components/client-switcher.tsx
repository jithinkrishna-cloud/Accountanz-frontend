"use client";

import { ArrowRight, Building2, Check, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { health } from "../client-health";
import { useMyClients } from "../hooks/use-workspace";

/** With more clients than this the menu gets a search box. */
const SEARCH_FROM = 8;

/**
 * Team portal top bar: jump into one assigned client's workspace (/team/clients/:id). Navigation only: it never
 * filters My Tasks, the dashboard or any other page, so work on other clients stays in view.
 */
export function ClientSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { data } = useMyClients();
  const [q, setQ] = useState("");
  const clients = data ?? [];
  const currentId = Number(/^\/team\/clients\/(\d+)/.exec(pathname)?.[1] ?? 0);
  const current = clients.find((c) => c.id === currentId);
  const term = q.trim().toLowerCase();
  const shown = term ? clients.filter((c) => c.name.toLowerCase().includes(term) || c.legal_name.toLowerCase().includes(term)) : clients;

  if (!clients.length) return null;
  return (
    <DropdownMenu onOpenChange={(o) => !o && setQ("")}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="mr-1 max-w-56 gap-2" aria-label={current ? `Client: ${current.name}. Switch client` : "Switch client"}>
          <Building2 className="text-primary size-4 shrink-0" aria-hidden />
          <span className="truncate">{current ? current.name : "Switch client"}</span>
          <ChevronDown className="text-muted-foreground size-4 shrink-0" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-1">
        {clients.length > SEARCH_FROM && (
          <div className="relative p-1">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-3.5 -translate-y-1/2" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Search clients"
              aria-label="Search clients"
              className="bg-muted/50 focus:ring-ring/50 w-full rounded-md py-1.5 pr-2 pl-7 text-sm outline-none focus:ring-2"
            />
          </div>
        )}
        <div className="max-h-80 overflow-y-auto">
          {shown.map((c) => {
            const h = health(c);
            const mine = Number(c.my_open_tasks);
            return (
              <DropdownMenuItem key={c.id} onSelect={() => router.push(`/team/clients/${c.id}`)} className="items-start gap-2.5 py-2">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", h.attention ? "bg-amber-500" : "bg-emerald-500")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="text-muted-foreground block truncate text-xs">
                    <span className={h.attention ? "text-amber-600 dark:text-amber-400" : undefined}>{h.attention ? "Attention" : "On track"}</span>
                    {" · "}
                    {mine} {mine === 1 ? "task" : "tasks"}
                    {Number(c.my_reviews) > 0 && ` · ${Number(c.my_reviews)} to review`}
                    {h.attention && ` · ${h.reasons[0]}`}
                  </span>
                </span>
                {c.id === currentId && <Check className="text-primary mt-1 size-4 shrink-0" aria-label="Current client" />}
              </DropdownMenuItem>
            );
          })}
          {!shown.length && <p className="text-muted-foreground px-2 py-3 text-center text-sm">No client matches.</p>}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/team/clients" className="text-primary font-medium">
            View all clients <ArrowRight className="ml-auto size-4" aria-hidden />
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
