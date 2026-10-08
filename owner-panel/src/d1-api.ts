import type { Env } from './env';

type Row = Record<string, unknown>;

export function assertCloudflareCredentials(env: Env) {
  if (!env.CF_API_TOKEN) throw new Error('CF_API_TOKEN belum di-set (wrangler secret put CF_API_TOKEN)');
  if (!env.CF_ACCOUNT_ID) throw new Error('CF_ACCOUNT_ID belum di-set (wrangler secret put CF_ACCOUNT_ID)');
}

/** Minimal client for the Cloudflare D1 REST API, used to reach tenant databases. */
export class D1Api {
  constructor(private env: Env) {}

  private async call(path: string, init?: RequestInit) {
    assertCloudflareCredentials(this.env);
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${this.env.CF_ACCOUNT_ID}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      const msg = body.errors?.map((e: any) => e.message).join('; ') || `HTTP ${res.status}`;
      const hint = res.status === 401 || res.status === 403
        ? ' — cek CF_API_TOKEN: permission D1:Edit + Cloudflare Pages:Edit di akun yang sama dengan CF_ACCOUNT_ID'
        : '';
      throw new Error(`D1 API: ${msg}${hint}`);
    }
    return body.result;
  }

  async query<T extends Row = Row>(databaseId: string, sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.call(`/d1/database/${databaseId}/query`, {
      method: 'POST',
      body: JSON.stringify({ sql, params }),
    });
    return (result?.[0]?.results ?? []) as T[];
  }

  async findDatabaseId(name: string): Promise<string | null> {
    const result = await this.call(`/d1/database?name=${encodeURIComponent(name)}`);
    const match = (result as { uuid: string; name: string }[]).find((d) => d.name === name);
    return match?.uuid ?? null;
  }
}
