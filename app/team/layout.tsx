"use client";

import { PortalGuard } from "@/components/layouts/portal-guard";
import { PortalShell } from "@/components/layouts/portal-shell";
import { ClientSwitcher } from "@/features/workspace/components/client-switcher";

export default function TeamLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalGuard portal="team">
      {(user) => (
        <PortalShell portal="team" user={user} headerExtra={<ClientSwitcher />}>
          {children}
        </PortalShell>
      )}
    </PortalGuard>
  );
}
