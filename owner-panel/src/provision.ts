import { hashPassword } from '../../src/server/utils/crypto.utils';
import { DAY } from '../../src/server/modules/subscription/subscription.rules';
import { TENANT_MIGRATIONS } from './generated/tenant-migrations';
import { D1Api, assertCloudflareCredentials } from './d1-api';
import { nowSec, type Env } from './env';
import { getTenant, type Tenant } from './tenants';

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const tenantNames = (slug: string) => ({
  pagesProject: `${slug}-hris`,
  d1Name: `${slug}-hris-db`,
  baseUrl: `https://${slug}-hris.pages.dev`,
});

export const PROVISION_STEPS = ['d1', 'migrations', 'admin', 'settings', 'pages', 'deploy'] as const;
type Step = typeof PROVISION_STEPS[number];

export interface ProvisionResult {
  tenant: Tenant | null;
  completed: Step[];
  failedStep?: Step;
  error?: string;
  /** Only returned in the run that created the superadmin. Never stored. */
  adminPassword?: string;
  actionsUrl?: string;
  /** Set when GITHUB_TOKEN is absent: the owner runs the deploy workflow by hand. */
  manualDeploy?: { project: string; workflowUrl: string | null };
}

const randomToken = (bytes: number) =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const randomPassword = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => alphabet[b % alphabet.length]).join('');
};

async function cfApi(env: Env, path: string, init?: RequestInit) {
  assertCloudflareCredentials(env);
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
  });
  const body: any = await res.json().catch(() => ({}));
  return { ok: res.ok && body.success, status: res.status, body };
}

const cfError = (r: { status: number; body: any }) =>
  r.body?.errors?.map((e: any) => e.message).join('; ') || `HTTP ${r.status}`;

/**
 * Runs (or resumes) the provisioning pipeline. Every step is idempotent — it
 * checks for existing resources first — so a failed run can simply be retried.
 */
export async function runProvisioning(env: Env, slug: string): Promise<ProvisionResult> {
  const api = new D1Api(env);
  const completed: Step[] = [];
  const result: ProvisionResult = { tenant: null, completed };
  let current: Step = 'd1';

  const setStep = (step: Step) =>
    env.CONTROL_DB.prepare('UPDATE tenants SET provision_step = ?, updated_at = ? WHERE slug = ?')
      .bind(step, nowSec(), slug).run();

  try {
    let t = await getTenant(env, slug);
    if (!t) throw new Error(`Tenant ${slug} tidak ditemukan`);
    await env.CONTROL_DB.prepare("UPDATE tenants SET provision_status = 'provisioning', provision_error = NULL WHERE slug = ?")
      .bind(slug).run();

    // 1. D1 database
    current = 'd1';
    if (!t.d1_database_id) {
      let id = await api.findDatabaseId(t.d1_database_name);
      if (!id) {
        const r = await cfApi(env, '/d1/database', { method: 'POST', body: JSON.stringify({ name: t.d1_database_name }) });
        if (!r.ok) throw new Error(`Buat D1 gagal: ${cfError(r)}`);
        id = r.body.result.uuid as string;
      }
      await env.CONTROL_DB.prepare('UPDATE tenants SET d1_database_id = ? WHERE slug = ?').bind(id, slug).run();
      t = (await getTenant(env, slug))!;
    }
    const dbId = t.d1_database_id!;
    await setStep('d1'); completed.push('d1');

    // 2. Migrations — same bookkeeping table as `wrangler d1 migrations apply`
    current = 'migrations';
    await api.query(dbId, `CREATE TABLE IF NOT EXISTS d1_migrations(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)`);
    const applied = new Set((await api.query<{ name: string }>(dbId, 'SELECT name FROM d1_migrations')).map((r) => r.name));
    for (const m of TENANT_MIGRATIONS) {
      if (applied.has(m.name)) continue;
      await api.query(dbId, `${m.sql.trim().replace(/;?\s*$/, ';')}\nINSERT INTO d1_migrations (name) VALUES ('${m.name.replace(/'/g, "''")}');`);
    }
    await setStep('migrations'); completed.push('migrations');

    // 3. First superadmin
    current = 'admin';
    const [{ n }] = await api.query<{ n: number }>(dbId, "SELECT count(*) AS n FROM users WHERE role = 'superadmin'");
    if (Number(n) === 0) {
      if (!t.admin_email) throw new Error('admin_email kosong');
      const password = randomPassword();
      const now = nowSec();
      await api.query(
        dbId,
        `INSERT INTO users (id, email, password_hash, role, branch_id, is_active, created_at, updated_at)
         VALUES (?, ?, ?, 'superadmin', NULL, 1, ?, ?)`,
        [crypto.randomUUID(), t.admin_email, await hashPassword(password), now, now],
      );
      result.adminPassword = password;
    }
    await setStep('admin'); completed.push('admin');

    // 4. Trial settings — only keys not set yet, so a retry never resets the trial
    current = 'settings';
    const existing = new Set((await api.query<{ key: string }>(dbId, 'SELECT key FROM system_settings')).map((r) => r.key));
    const defaults: Record<string, string> = {
      plan: 'trial',
      period_end: String(nowSec() + (t.trial_days ?? 14) * DAY),
      grace_days: '7',
      manual_override: '',
    };
    const missing = Object.entries(defaults).filter(([k]) => !existing.has(k));
    if (missing.length) {
      await api.query(
        dbId,
        `INSERT INTO system_settings (key, value, updated_at) VALUES ${missing.map(() => '(?, ?, unixepoch())').join(', ')}`,
        missing.flat(),
      );
    }
    await setStep('settings'); completed.push('settings');

    // 5. Pages project with D1 binding + secrets
    current = 'pages';
    const project = t.pages_project!;
    const got = await cfApi(env, `/pages/projects/${project}`);
    if (!got.ok) {
      if (got.status !== 404) throw new Error(`Cek Pages project gagal: ${cfError(got)}`);
      const config = {
        compatibility_date: '2024-09-23',
        compatibility_flags: ['nodejs_compat'],
        d1_databases: { DB: { id: dbId } },
        env_vars: {
          JWT_SECRET: { type: 'secret_text', value: randomToken(48) },
          CORS_ORIGINS: { type: 'plain_text', value: t.base_url },
          ENVIRONMENT: { type: 'plain_text', value: 'production' },
        },
      };
      const r = await cfApi(env, '/pages/projects', {
        method: 'POST',
        body: JSON.stringify({ name: project, production_branch: 'main', deployment_configs: { production: config, preview: config } }),
      });
      if (!r.ok) throw new Error(`Buat Pages project gagal: ${cfError(r)}`);
    }
    await setStep('pages'); completed.push('pages');

    // 6. Deploy code via GitHub Actions (workflow target=custom).
    // Without GITHUB_TOKEN the owner triggers the same workflow by hand.
    current = 'deploy';
    const workflowUrl = env.GITHUB_REPO ? `https://github.com/${env.GITHUB_REPO}/actions/workflows/deploy.yml` : null;
    if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
      result.manualDeploy = { project, workflowUrl };
    } else {
      const gh = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/deploy.yml/dispatches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'neohris-owner-panel',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ ref: env.GITHUB_REF || 'main', inputs: { target: 'custom', project } }),
      });
      if (gh.status !== 204) throw new Error(`Trigger GitHub Actions gagal: HTTP ${gh.status} ${await gh.text()}`);
      result.actionsUrl = workflowUrl!;
    }
    await setStep('deploy'); completed.push('deploy');

    await env.CONTROL_DB.prepare("UPDATE tenants SET provision_status = 'ready', updated_at = ? WHERE slug = ?")
      .bind(nowSec(), slug).run();
  } catch (error: any) {
    result.failedStep = current;
    result.error = error?.message || String(error);
    await env.CONTROL_DB.prepare("UPDATE tenants SET provision_status = 'failed', provision_error = ?, updated_at = ? WHERE slug = ?")
      .bind(`[${current}] ${result.error}`, nowSec(), slug).run();
  }

  result.tenant = await getTenant(env, slug);
  return result;
}
