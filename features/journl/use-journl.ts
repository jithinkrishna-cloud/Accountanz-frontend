import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { journlService } from "./journl-service";

const key = (clientId: number) => ["journl", "admin-connection", clientId] as const;

export const useAdminJournlConnection = (clientId: number) =>
  useQuery({ queryKey: key(clientId), queryFn: () => journlService.adminConnection(clientId) });

/** Connecting also sets the client's accounting software to JournL, so the client detail is refetched too. */
function useOnChange(clientId: number) {
  const qc = useQueryClient();
  return (data: unknown) => {
    qc.setQueryData(key(clientId), data);
    void qc.invalidateQueries({ queryKey: ["admin", "clients", "detail", clientId] });
  };
}

export function useAdminJournlConnect(clientId: number) {
  const onSuccess = useOnChange(clientId);
  return useMutation({ mutationFn: (code: string) => journlService.adminConnect(clientId, code), onSuccess });
}

export function useAdminJournlDisconnect(clientId: number) {
  const onSuccess = useOnChange(clientId);
  return useMutation({ mutationFn: () => journlService.adminDisconnect(clientId), onSuccess });
}
