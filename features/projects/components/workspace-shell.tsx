"use client";

import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { ArrowLeft, ChevronsLeft, ChevronsRight, LayoutGrid, Menu, Plus, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/layouts/logo";
import { ProfileMenu } from "@/components/layouts/profile-menu";
import { ErrorState, FullPageLoader } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useSession } from "@/features/auth/hooks/use-session";
import { PORTAL_HOME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/auth";
import { useSpaces } from "../hooks/use-projects";

function SpaceNav({ user, collapsed = false, onNavigate }: { user: SessionUser; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: spaces } = useSpaces({});
  // Expanded: full-width rows. Collapsed: centred square icon buttons, each with its name as a hover title.
  const link = (active: boolean) =>
    cn(
      "flex items-center rounded-lg text-sm transition-colors",
      collapsed ? "mx-auto size-10 justify-center" : "gap-3 px-3 py-2",
      active ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium shadow-sm" : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    );

  return (
    <div className="bg-sidebar text-sidebar-foreground border-sidebar-border flex h-full flex-col border-r">
      <div className={cn("px-5 py-5", collapsed && "flex justify-center px-0 py-3")}>
        <Logo collapsed={collapsed} />
        <p className={cn("text-sidebar-muted mt-2 text-[11px] font-semibold tracking-[0.14em] uppercase", collapsed && "hidden")}>Workspace</p>
      </div>
      <nav className={cn("no-scrollbar flex-1 overflow-y-auto pb-4", collapsed ? "space-y-3 px-2" : "space-y-6 px-3")} aria-label="Workspace">
        <ul className="space-y-0.5">
          <li>
            <Link href={PORTAL_HOME[user.portal]} onClick={onNavigate} className={link(false)} title={collapsed ? "Back to Accountanz" : undefined} aria-label={collapsed ? "Back to Accountanz" : undefined}>
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">Back to Accountanz</span>}
            </Link>
          </li>
          <li>
            <Link href="/projects" onClick={onNavigate} aria-current={pathname === "/projects" ? "page" : undefined} className={link(pathname === "/projects")} title={collapsed ? "All spaces" : undefined} aria-label={collapsed ? "All spaces" : undefined}>
              <LayoutGrid className="size-4 shrink-0" aria-hidden />
              {!collapsed && <span className="truncate">All spaces</span>}
            </Link>
          </li>
        </ul>
        <div>
          {collapsed ? (
            <div className="border-sidebar-border mx-2 mb-3 border-t" aria-hidden />
          ) : (
            <div className="flex items-center justify-between px-3 pb-2">
              <p className="text-sidebar-muted text-[11px] font-semibold tracking-[0.14em] uppercase">Spaces</p>
              <Link href="/projects/new" onClick={onNavigate} className="text-sidebar-muted hover:text-sidebar-foreground" aria-label="Create space" title="Create space">
                <Plus className="size-4" />
              </Link>
            </div>
          )}
          <ul className={cn(collapsed ? "space-y-1.5" : "space-y-0.5")}>
            {spaces?.map((s) => {
              const href = `/projects/${s.space_key}`;
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const badge = s.space_key.slice(0, 2);
              return (
                <li key={s.id}>
                  {collapsed ? (
                    // The badge is the button: filled when it's the open space.
                    <Link
                      href={`${href}/board`}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={s.name}
                      aria-label={s.name}
                      className={cn(
                        "mx-auto flex size-10 items-center justify-center rounded-lg text-[11px] font-bold transition-colors",
                        active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm" : "bg-sidebar-accent text-sidebar-accent-foreground hover:ring-sidebar-primary/60 hover:ring-2",
                      )}
                    >
                      {badge}
                    </Link>
                  ) : (
                    <Link href={`${href}/board`} onClick={onNavigate} aria-current={active ? "page" : undefined} className={link(active)}>
                      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded text-[10px] font-bold", active ? "bg-white/20" : "bg-sidebar-accent text-sidebar-accent-foreground")}>{badge}</span>
                      <span className="truncate">{s.name}</span>
                    </Link>
                  )}
                </li>
              );
            })}
            {collapsed && (
              <li>
                <Link
                  href="/projects/new"
                  onClick={onNavigate}
                  title="Create space"
                  aria-label="Create space"
                  className="text-sidebar-muted hover:text-sidebar-foreground hover:border-sidebar-foreground/40 border-sidebar-border mx-auto flex size-10 items-center justify-center rounded-lg border border-dashed transition-colors"
                >
                  <Plus className="size-4" />
                </Link>
              </li>
            )}
            {spaces?.length === 0 && !collapsed && <li className="text-sidebar-muted px-3 py-1 text-xs">No spaces yet</li>}
          </ul>
        </div>
      </nav>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { data: user, isPending, error, refetch } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!isPending && user === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isPending, user, router, pathname]);

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} className="min-h-screen" />;
  if (isPending || !user) return <FullPageLoader />;
  if (user.portal === "app") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <ShieldAlert className="text-warning size-10" aria-hidden />
        <h1 className="text-xl font-semibold">The Workspace is for the Accountanz team</h1>
        <Button asChild className="mt-2">
          <Link href={PORTAL_HOME[user.portal]}>Go to my portal</Link>
        </Button>
      </main>
    );
  }

  return (
    <div className={cn("min-h-screen lg:pl-64", collapsed && "lg:pl-16")}>
      <aside className={cn("fixed inset-y-0 left-0 hidden w-64 lg:block", collapsed && "w-16")}>
        <SpaceNav user={user} collapsed={collapsed} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-none p-0">
          <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
          <SpaceNav user={user} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <header className="bg-background/90 sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
        <Button variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Open sidebar" : "Close sidebar"}>
          {collapsed ? <ChevronsRight className="size-5" aria-hidden /> : <ChevronsLeft className="size-5" aria-hidden />}
        </Button>
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Menu className="size-5" />
        </Button>
        <span className="text-muted-foreground text-sm">Workspace</span>
        <div className="ml-auto flex items-center gap-1">
          <NotificationBell />
          <ProfileMenu portal={user.portal} user={user} />
        </div>
      </header>
      <main className="w-full min-w-0 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

/** Workspace layout: staff only (the API enforces it too), with its own space sidebar. */
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
