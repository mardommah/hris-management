export type SubStatus = 'active' | 'read_only' | 'suspended';

export interface Subscription {
  plan: string;
  status: SubStatus;
  periodEnd: string | null;
  graceEndsAt: string | null;
  graceDays: number;
  daysLeft: number | null;
  manualOverride: '' | 'suspended';
  suspendedReason: string | null;
}

export interface Uptime { checks: number; api: number; db: number; avgLatencyMs: number }

export interface Tenant {
  slug: string;
  name: string;
  base_url: string;
  pages_project: string | null;
  d1_database_name: string;
  d1_database_id: string | null;
  provision_status: 'provisioning' | 'ready' | 'failed';
  provision_step: string | null;
  provision_error: string | null;
  admin_email: string | null;
  trial_days: number | null;
  created_at: number;
}

export interface HealthCheck { checked_at: number; api_ok: number; db_ok: number; http_status: number | null; latency_ms: number; tenant_status: string | null; error: string | null }

export interface TenantSummary extends Tenant {
  lastCheck: HealthCheck | null;
  uptime24h: Uptime | null;
  uptime7d: Uptime | null;
  openIncidents: number;
  subscription: Subscription | null;
  logins24h: { total: number; failed: number } | null;
  error: string | null;
}

export interface Payment { id: number; plan: string; amount: number; months: number; period_end_after: number; method: string; reference: string | null; recorded_by: string; created_at: number }
export interface Incident { id: number; kind: string; started_at: number; resolved_at: number | null; last_error: string | null }
export interface UptimeDay { date: string; checks_total: number; api_ok_count: number; db_ok_count: number; avg_latency_ms: number | null }

export interface TenantDetail extends Tenant {
  subscription: Subscription | null;
  error: string | null;
  payments: Payment[];
  incidents: Incident[];
  uptimeDaily: UptimeDay[];
  uptime24h: Uptime | null;
  uptime7d: Uptime | null;
}

export interface LoginEvent { email: string; success: number; failure_reason: string | null; ip: string | null; country: string | null; user_agent: string | null; created_at: number }
export interface AuditEntry { id: number; actor_email: string; action: string; tenant_slug: string | null; detail: string | null; created_at: number }

export interface ProvisionResult {
  tenant: Tenant | null;
  completed: string[];
  failedStep?: string;
  error?: string;
  adminPassword?: string;
  actionsUrl?: string;
  manualDeploy?: { project: string; workflowUrl: string | null };
}
