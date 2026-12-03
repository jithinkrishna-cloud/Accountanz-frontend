/** Mirrors backend ConnectionView (journl.connection.service.ts): no ids, grants or tokens. */
export type JournlConnectionStatus = "connected" | "needs_reconnect" | "disconnected";

export interface JournlConnection {
  status: JournlConnectionStatus;
  companyName: string;
  companyGstin: string | null;
  connectedAt: string;
  connectedVia: "client_portal" | "staff";
  disconnectedAt: string | null;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  stale: boolean;
  purgeOn: string | null;
}
