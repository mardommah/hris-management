import { computeState, parseSettings, type SubscriptionState } from '../../src/server/modules/subscription/subscription.rules';
import { D1Api } from './d1-api';
import { nowSec, type Env } from './env';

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
  updated_at: number;
}

export async function listTenants(env: Env): Promise<Tenant[]> {
  const { results } = await env.CONTROL_DB.prepare('SELECT * FROM tenants ORDER BY name').all<Tenant>();
  return results;
}

export async function getTenant(env: Env, slug: string): Promise<Tenant | null> {
  return env.CONTROL_DB.prepare('SELECT * FROM tenants WHERE slug = ?').bind(slug).first<Tenant>();
}

/** Subscription state read straight from the tenant DB (the source of truth). */
export async function readSubscription(env: Env, t: Tenant): Promise<SubscriptionState> {
  if (!t.d1_database_id) throw new Error('Tenant belum punya D1');
  const rows = await new D1Api(env).query<{ key: string; value: string }>(
    t.d1_database_id,
    'SELECT key, value FROM system_settings',
  );
  return computeState(parseSettings(rows), nowSec());
}

/** Upsert system_settings keys in the tenant DB in a single statement. */
export async function writeSettings(env: Env, t: Tenant, values: Record<string, string>) {
  if (!t.d1_database_id) throw new Error('Tenant belum punya D1');
  const entries = Object.entries(values);
  if (entries.length === 0) return;
  const placeholders = entries.map(() => '(?, ?, unixepoch())').join(', ');
  await new D1Api(env).query(
    t.d1_database_id,
    `INSERT INTO system_settings (key, value, updated_at) VALUES ${placeholders}
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    entries.flat(),
  );
}

export async function audit(env: Env, actor: string, action: string, tenantSlug: string | null, detail?: unknown) {
  await env.CONTROL_DB.prepare(
    'INSERT INTO owner_audit_log (actor_email, action, tenant_slug, detail, created_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(actor, action, tenantSlug, detail === undefined ? null : JSON.stringify(detail), nowSec()).run();
}

/** Add calendar months in UTC, clamping to the last day of the target month. */
export function addMonths(sec: number, months: number): number {
  const d = new Date(sec * 1000);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return Math.floor(d.getTime() / 1000);
}
