export interface AuditLog {
  id: number;
  /** UTC. */
  created_at: string;
  action: string;
  actor_email: string | null;
  /** The person's current name (null for system entries or removed users). */
  actor_name: string | null;
  actor_role: string | null;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  client_id: number | null;
  client_name: string | null;
}

/** Search plus an IST date range (YYYY-MM-DD, both ends included). */
export interface AuditFilters {
  q?: string;
  from?: string;
  to?: string;
}
