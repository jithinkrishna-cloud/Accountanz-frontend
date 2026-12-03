import { api } from "@/lib/api-client";
import type { JournlConnection } from "./types";

export const journlService = {
  adminConnection: (clientId: number) => api<JournlConnection | null>(`/admin/clients/${clientId}/journl/connection`),
  adminConnect: (clientId: number, code: string) =>
    api<JournlConnection>(`/admin/clients/${clientId}/journl/connect`, { method: "POST", body: { code } }),
  adminDisconnect: (clientId: number) => api<JournlConnection>(`/admin/clients/${clientId}/journl/connection`, { method: "DELETE" }),
};
