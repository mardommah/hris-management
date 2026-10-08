import { D1Api } from './d1-api';
import { nowSec, witaDate, type Env } from './env';
import { listTenants, type Tenant } from './tenants';

const PROBE_TIMEOUT_MS = 10_000;
const FAILS_TO_OPEN_INCIDENT = 3;
const HEALTH_RETENTION_DAYS = 7;
const LOGIN_RETENTION_DAYS = 90;

async function probeTenant(env: Env, t: Tenant) {
  const started = Date.now();
  let apiOk = false, dbOk = false, httpStatus: number | null = null, tenantStatus: string | null = null, error: string | null = null;
  try {
    const res = await fetch(`${t.base_url}/api/health`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    httpStatus = res.status;
    const body: any = await res.json().catch(() => null);
    apiOk = body?.api === 'ok';
    dbOk = body?.db === 'ok';
    tenantStatus = typeof body?.status === 'string' ? body.status : null;
    if (!apiOk) error = `HTTP ${res.status}: respons /api/health tidak dikenali`;
    else if (!dbOk) error = 'DB error';
  } catch (e: any) {
    error = e?.name === 'TimeoutError' ? `timeout ${PROBE_TIMEOUT_MS}ms` : e?.message || String(e);
  }
  const latency = Date.now() - started;
  const now = nowSec();

  await env.CONTROL_DB.prepare(
    `INSERT INTO health_checks (tenant_slug, checked_at, api_ok, db_ok, http_status, latency_ms, tenant_status, error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(t.slug, now, apiOk ? 1 : 0, dbOk ? 1 : 0, httpStatus, latency, tenantStatus, error).run();

  await trackIncident(env, t.slug, 'api_down', apiOk, error, now);
  // DB status is only meaningful when the API answered.
  if (apiOk) await trackIncident(env, t.slug, 'db_down', dbOk, error, now);
}

async function trackIncident(env: Env, slug: string, kind: 'api_down' | 'db_down', ok: boolean, error: string | null, now: number) {
  const open = await env.CONTROL_DB.prepare(
    'SELECT id FROM incidents WHERE tenant_slug = ? AND kind = ? AND resolved_at IS NULL',
  ).bind(slug, kind).first<{ id: number }>();

  if (ok) {
    if (open) await env.CONTROL_DB.prepare('UPDATE incidents SET resolved_at = ? WHERE id = ?').bind(now, open.id).run();
    return;
  }
  if (open) {
    await env.CONTROL_DB.prepare('UPDATE incidents SET last_error = ? WHERE id = ?').bind(error, open.id).run();
    return;
  }
  const col = kind === 'api_down' ? 'api_ok' : 'db_ok';
  const { results } = await env.CONTROL_DB.prepare(
    `SELECT ${col} AS ok, checked_at FROM health_checks WHERE tenant_slug = ? ORDER BY checked_at DESC LIMIT ?`,
  ).bind(slug, FAILS_TO_OPEN_INCIDENT).all<{ ok: number; checked_at: number }>();
  if (results.length === FAILS_TO_OPEN_INCIDENT && results.every((r) => r.ok === 0)) {
    await env.CONTROL_DB.prepare(
      'INSERT INTO incidents (tenant_slug, kind, started_at, last_error) VALUES (?, ?, ?, ?)',
    ).bind(slug, kind, results[results.length - 1].checked_at, error).run();
  }
}

export async function probeAll(env: Env) {
  const tenants = (await listTenants(env)).filter((t) => t.provision_status === 'ready');
  await Promise.allSettled(tenants.map((t) => probeTenant(env, t)));
}

/** Rollup yesterday (WITA) into uptime_daily, then apply retention. */
export async function dailyMaintenance(env: Env) {
  const now = nowSec();
  const yesterday = witaDate(now - 86400);
  const start = Math.floor(Date.parse(`${yesterday}T00:00:00+08:00`) / 1000);
  const end = start + 86400;

  await env.CONTROL_DB.prepare(
    `INSERT OR REPLACE INTO uptime_daily (tenant_slug, date, checks_total, api_ok_count, db_ok_count, avg_latency_ms)
     SELECT tenant_slug, ?, count(*), sum(api_ok), sum(db_ok), CAST(avg(latency_ms) AS INTEGER)
     FROM health_checks WHERE checked_at >= ? AND checked_at < ? GROUP BY tenant_slug`,
  ).bind(yesterday, start, end).run();

  await env.CONTROL_DB.prepare('DELETE FROM health_checks WHERE checked_at < ?')
    .bind(now - HEALTH_RETENTION_DAYS * 86400).run();

  const api = new D1Api(env);
  const cutoff = now - LOGIN_RETENTION_DAYS * 86400;
  const tenants = (await listTenants(env)).filter((t) => t.d1_database_id && t.provision_status === 'ready');
  const results = await Promise.allSettled(
    tenants.map((t) => api.query(t.d1_database_id!, 'DELETE FROM login_events WHERE created_at < ?', [cutoff])),
  );
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.error(`login_events retention failed for ${tenants[i].slug}:`, r.reason);
  });
}
