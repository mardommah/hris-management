import { Hono } from 'hono';
import { requireOwner } from './access';
import { D1Api } from './d1-api';
import { endOfDayWita, nowSec, type AppEnv, type Env } from './env';
import { dailyMaintenance, probeAll } from './probe';
import { runProvisioning, SLUG_RE, tenantNames } from './provision';
import { addMonths, audit, getTenant, listTenants, readSubscription, writeSettings, type Tenant } from './tenants';

const app = new Hono<AppEnv>();

app.use('*', requireOwner);

app.onError((err, c) => {
  const status = (err as any).status === 404 ? 404 : 500;
  if (status === 500) console.error(err);
  return c.json({ success: false, error: err.message || 'Internal error' }, status);
});

app.get('/api/me', (c) => c.json({ success: true, data: { email: c.get('ownerEmail') } }));

const toIso = (sec: number | null | undefined) => (sec ? new Date(sec * 1000).toISOString() : null);

const subscriptionView = (s: Awaited<ReturnType<typeof readSubscription>>) => ({
  plan: s.plan,
  status: s.status,
  periodEnd: toIso(s.periodEnd),
  graceEndsAt: toIso(s.graceEndsAt),
  graceDays: s.graceDays,
  daysLeft: s.daysLeft,
  manualOverride: s.manualOverride,
  suspendedReason: s.suspendedReason,
});

async function uptime(env: Env, slug: string, sinceSec: number) {
  const r = await env.CONTROL_DB.prepare(
    `SELECT count(*) AS total, sum(api_ok) AS api, sum(db_ok) AS db, CAST(avg(latency_ms) AS INTEGER) AS latency
     FROM health_checks WHERE tenant_slug = ? AND checked_at >= ?`,
  ).bind(slug, sinceSec).first<{ total: number; api: number; db: number; latency: number }>();
  if (!r || !r.total) return null;
  return { checks: r.total, api: r.api / r.total, db: r.db / r.total, avgLatencyMs: r.latency };
}

async function requireTenant(env: Env, slug: string): Promise<Tenant> {
  const t = await getTenant(env, slug);
  if (!t) throw Object.assign(new Error(`Tenant '${slug}' tidak ditemukan`), { status: 404 });
  return t;
}

// ---------- Overview ----------

app.get('/api/tenants', async (c) => {
  const env = c.env;
  const now = nowSec();
  const api = new D1Api(env);
  const tenants = await listTenants(env);

  const data = await Promise.all(tenants.map(async (t) => {
    const [last, up24, up7, incidents] = await Promise.all([
      env.CONTROL_DB.prepare('SELECT * FROM health_checks WHERE tenant_slug = ? ORDER BY checked_at DESC LIMIT 1').bind(t.slug).first(),
      uptime(env, t.slug, now - 86400),
      uptime(env, t.slug, now - 7 * 86400),
      env.CONTROL_DB.prepare('SELECT count(*) AS n FROM incidents WHERE tenant_slug = ? AND resolved_at IS NULL').bind(t.slug).first<{ n: number }>(),
    ]);
    let subscription = null, logins24h = null, error: string | null = null;
    if (t.d1_database_id && t.provision_status === 'ready') {
      try {
        const [s, [l]] = await Promise.all([
          readSubscription(env, t),
          api.query<{ total: number; failed: number }>(
            t.d1_database_id,
            'SELECT count(*) AS total, sum(CASE WHEN success = 0 THEN 1 ELSE 0 END) AS failed FROM login_events WHERE created_at >= ?',
            [now - 86400],
          ),
        ]);
        subscription = subscriptionView(s);
        logins24h = { total: Number(l?.total ?? 0), failed: Number(l?.failed ?? 0) };
      } catch (e: any) {
        error = e.message;
      }
    }
    return { ...t, lastCheck: last, uptime24h: up24, uptime7d: up7, openIncidents: incidents?.n ?? 0, subscription, logins24h, error };
  }));
  return c.json({ success: true, data });
});

// ---------- Register existing tenant ----------

app.post('/api/tenants', async (c) => {
  const env = c.env;
  const b = await c.req.json().catch(() => ({}));
  const slug = String(b.slug || '').trim();
  const name = String(b.name || '').trim();
  const baseUrl = String(b.baseUrl || '').trim().replace(/\/+$/, '');
  const d1Name = String(b.d1DatabaseName || '').trim();
  const pagesProject = String(b.pagesProject || '').trim() || null;

  if (!SLUG_RE.test(slug)) return c.json({ success: false, error: 'Slug harus huruf kecil/angka/strip' }, 400);
  if (!name || !d1Name) return c.json({ success: false, error: 'Nama dan nama D1 wajib diisi' }, 400);
  if (!/^https:\/\/[^/]+$/.test(baseUrl)) return c.json({ success: false, error: 'Base URL harus https://domain tanpa path' }, 400);
  if (await getTenant(env, slug)) return c.json({ success: false, error: 'Slug sudah terdaftar' }, 409);

  const api = new D1Api(env);
  const dbId = await api.findDatabaseId(d1Name);
  if (!dbId) return c.json({ success: false, error: `D1 '${d1Name}' tidak ditemukan di akun Cloudflare` }, 400);
  try {
    await api.query(dbId, 'SELECT count(*) FROM system_settings');
    await api.query(dbId, 'SELECT count(*) FROM login_events');
  } catch {
    return c.json({ success: false, error: `D1 '${d1Name}' belum punya tabel system_settings/login_events — apply migrasi 0006 dulu` }, 400);
  }

  const now = nowSec();
  await env.CONTROL_DB.prepare(
    `INSERT INTO tenants (slug, name, base_url, pages_project, d1_database_name, d1_database_id, provision_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'ready', ?, ?)`,
  ).bind(slug, name, baseUrl, pagesProject, d1Name, dbId, now, now).run();
  await audit(env, c.get('ownerEmail'), 'tenant.register', slug, { name, baseUrl, d1Name, pagesProject });
  return c.json({ success: true, data: await getTenant(env, slug) }, 201);
});

// ---------- Provision new tenant ----------

app.post('/api/tenants/provision', async (c) => {
  const env = c.env;
  const b = await c.req.json().catch(() => ({}));
  const slug = String(b.slug || '').trim();
  const name = String(b.name || '').trim();
  const adminEmail = String(b.adminEmail || '').trim().toLowerCase();
  const trialDays = Number(b.trialDays ?? 14);

  if (!SLUG_RE.test(slug) || slug.length > 40) return c.json({ success: false, error: 'Slug harus huruf kecil/angka/strip, maks 40 karakter' }, 400);
  if (!name) return c.json({ success: false, error: 'Nama company wajib diisi' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) return c.json({ success: false, error: 'Email admin tidak valid' }, 400);
  if (!Number.isInteger(trialDays) || trialDays < 0 || trialDays > 365) return c.json({ success: false, error: 'Trial 0–365 hari' }, 400);
  if (await getTenant(env, slug)) return c.json({ success: false, error: 'Slug sudah terdaftar' }, 409);

  const n = tenantNames(slug);
  const now = nowSec();
  await env.CONTROL_DB.prepare(
    `INSERT INTO tenants (slug, name, base_url, pages_project, d1_database_name, provision_status, admin_email, trial_days, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'provisioning', ?, ?, ?, ?)`,
  ).bind(slug, name, n.baseUrl, n.pagesProject, n.d1Name, adminEmail, trialDays, now, now).run();
  await audit(env, c.get('ownerEmail'), 'tenant.provision.start', slug, { name, adminEmail, trialDays });

  const result = await runProvisioning(env, slug);
  await audit(env, c.get('ownerEmail'), result.error ? 'tenant.provision.failed' : 'tenant.provision.done', slug,
    { completed: result.completed, failedStep: result.failedStep, error: result.error });
  return c.json({ success: !result.error, data: result }, result.error ? 207 : 201);
});

app.post('/api/tenants/:slug/provision/retry', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  if (t.provision_status === 'ready') return c.json({ success: false, error: 'Tenant sudah siap' }, 400);
  const result = await runProvisioning(env, t.slug);
  await audit(env, c.get('ownerEmail'), result.error ? 'tenant.provision.failed' : 'tenant.provision.done', t.slug,
    { completed: result.completed, failedStep: result.failedStep, error: result.error, retry: true });
  return c.json({ success: !result.error, data: result }, result.error ? 207 : 200);
});

// ---------- Tenant detail ----------

app.get('/api/tenants/:slug', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  const now = nowSec();
  const [payments, incidents, daily, up24, up7] = await Promise.all([
    env.CONTROL_DB.prepare('SELECT * FROM payments WHERE tenant_slug = ? ORDER BY created_at DESC LIMIT 50').bind(t.slug).all(),
    env.CONTROL_DB.prepare('SELECT * FROM incidents WHERE tenant_slug = ? ORDER BY started_at DESC LIMIT 20').bind(t.slug).all(),
    env.CONTROL_DB.prepare('SELECT * FROM uptime_daily WHERE tenant_slug = ? ORDER BY date DESC LIMIT 30').bind(t.slug).all(),
    uptime(env, t.slug, now - 86400),
    uptime(env, t.slug, now - 7 * 86400),
  ]);
  let subscription = null, error: string | null = null;
  if (t.d1_database_id && t.provision_status === 'ready') {
    try { subscription = subscriptionView(await readSubscription(env, t)); } catch (e: any) { error = e.message; }
  }
  return c.json({
    success: true,
    data: { ...t, subscription, error, payments: payments.results, incidents: incidents.results, uptimeDaily: daily.results, uptime24h: up24, uptime7d: up7 },
  });
});

app.get('/api/tenants/:slug/logins', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  if (!t.d1_database_id) return c.json({ success: true, data: [] });
  const days = Math.min(Math.max(Number(c.req.query('days') || 7), 1), 90);
  const limit = Math.min(Math.max(Number(c.req.query('limit') || 100), 1), 500);
  const success = c.req.query('success');
  const email = (c.req.query('email') || '').trim().toLowerCase();

  const where = ['created_at >= ?'];
  const params: unknown[] = [nowSec() - days * 86400];
  if (success === '1' || success === '0') { where.push('success = ?'); params.push(Number(success)); }
  if (email) { where.push('lower(email) LIKE ?'); params.push(`%${email}%`); }
  params.push(limit);

  const rows = await new D1Api(env).query(
    t.d1_database_id,
    `SELECT email, success, failure_reason, ip, country, user_agent, created_at
     FROM login_events WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ?`,
    params,
  );
  return c.json({ success: true, data: rows });
});

app.get('/api/tenants/:slug/health', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  const hours = Math.min(Math.max(Number(c.req.query('hours') || 24), 1), 168);
  const { results } = await env.CONTROL_DB.prepare(
    'SELECT * FROM health_checks WHERE tenant_slug = ? AND checked_at >= ? ORDER BY checked_at DESC',
  ).bind(t.slug, nowSec() - hours * 3600).all();
  return c.json({ success: true, data: results });
});

// ---------- Subscription control ----------

app.post('/api/tenants/:slug/payments', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  const b = await c.req.json().catch(() => ({}));
  const plan = String(b.plan || '').trim();
  const amount = Number(b.amount);
  const months = Number(b.months);
  const method = String(b.method || '').trim();
  const reference = String(b.reference || '').trim() || null;

  if (!plan || plan === 'trial' || plan === 'unmanaged') return c.json({ success: false, error: 'Nama paket wajib (bukan trial/unmanaged)' }, 400);
  if (!Number.isInteger(amount) || amount <= 0) return c.json({ success: false, error: 'Nominal harus angka bulat > 0' }, 400);
  if (!Number.isInteger(months) || months < 1 || months > 36) return c.json({ success: false, error: 'Durasi 1–36 bulan' }, 400);
  if (!method) return c.json({ success: false, error: 'Metode pembayaran wajib' }, 400);

  const before = await readSubscription(env, t);
  const base = Math.max(before.periodEnd ?? 0, nowSec());
  const periodEnd = addMonths(base, months);

  // Tenant DB first: if this fails, nothing is recorded and the owner retries.
  await writeSettings(env, t, { plan, period_end: String(periodEnd) });
  await env.CONTROL_DB.prepare(
    `INSERT INTO payments (tenant_slug, plan, amount, months, period_end_before, period_end_after, method, reference, recorded_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(t.slug, plan, amount, months, before.periodEnd, periodEnd, method, reference, c.get('ownerEmail'), nowSec()).run();
  await audit(env, c.get('ownerEmail'), 'subscription.payment', t.slug, { plan, amount, months, method, reference, periodEndBefore: before.periodEnd, periodEndAfter: periodEnd });

  return c.json({ success: true, data: subscriptionView(await readSubscription(env, t)) });
});

app.put('/api/tenants/:slug/subscription', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  const b = await c.req.json().catch(() => ({}));
  const values: Record<string, string> = {};

  if (b.plan !== undefined) {
    const plan = String(b.plan).trim();
    if (!plan) return c.json({ success: false, error: 'Paket tidak boleh kosong' }, 400);
    values.plan = plan;
  }
  if (b.periodEnd !== undefined) {
    const sec = endOfDayWita(String(b.periodEnd));
    if (sec === null) return c.json({ success: false, error: 'Tanggal berakhir harus YYYY-MM-DD' }, 400);
    values.period_end = String(sec);
  }
  if (b.graceDays !== undefined) {
    const g = Number(b.graceDays);
    if (!Number.isInteger(g) || g < 0 || g > 90) return c.json({ success: false, error: 'Masa tenggang 0–90 hari' }, 400);
    values.grace_days = String(g);
  }
  if (Object.keys(values).length === 0) return c.json({ success: false, error: 'Tidak ada perubahan' }, 400);

  const before = await readSubscription(env, t);
  await writeSettings(env, t, values);
  await audit(env, c.get('ownerEmail'), 'subscription.update', t.slug, { before: subscriptionView(before), set: values });
  return c.json({ success: true, data: subscriptionView(await readSubscription(env, t)) });
});

app.post('/api/tenants/:slug/suspend', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  const b = await c.req.json().catch(() => ({}));
  const reason = String(b.reason || '').trim();
  if (!reason) return c.json({ success: false, error: 'Alasan wajib diisi' }, 400);
  await writeSettings(env, t, { manual_override: 'suspended', suspended_reason: reason.slice(0, 500) });
  await audit(env, c.get('ownerEmail'), 'tenant.suspend', t.slug, { reason });
  return c.json({ success: true, data: subscriptionView(await readSubscription(env, t)) });
});

app.post('/api/tenants/:slug/resume', async (c) => {
  const env = c.env;
  const t = await requireTenant(env, c.req.param('slug'));
  await writeSettings(env, t, { manual_override: '', suspended_reason: '' });
  await audit(env, c.get('ownerEmail'), 'tenant.resume', t.slug);
  return c.json({ success: true, data: subscriptionView(await readSubscription(env, t)) });
});

// ---------- Misc ----------

app.get('/api/audit', async (c) => {
  const { results } = await c.env.CONTROL_DB.prepare('SELECT * FROM owner_audit_log ORDER BY created_at DESC LIMIT 200').all();
  return c.json({ success: true, data: results });
});

app.post('/api/probe', async (c) => {
  await probeAll(c.env);
  return c.json({ success: true });
});

// Everything outside /api/* is the Svelte console (SPA fallback to index.html).
app.notFound((c) =>
  c.req.path.startsWith('/api/') ? c.json({ success: false, error: 'Not Found' }, 404) : c.env.ASSETS.fetch(c.req.raw),
);

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    if (event.cron === '5 16 * * *') ctx.waitUntil(dailyMaintenance(env));
    else ctx.waitUntil(probeAll(env));
  },
};
