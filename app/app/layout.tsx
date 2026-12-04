"use client";

import { PortalGuard } from "@/components/layouts/portal-guard";
import { PortalShell } from "@/components/layouts/portal-shell";
import { SignupResume } from "@/features/signup/components/signup-resume";

export default function ClientPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalGuard portal="app">
      {(user) => (
        <PortalShell portal="app" user={user}>
          <SignupResume />
          {children}
        </PortalShell>
      )}
    </PortalGuard>
  );
}
