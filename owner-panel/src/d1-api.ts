import type { Env } from './env';

type Row = Record<string, unknown>;

/** Minimal client for the Cloudflare D1 REST API, used to reach tenant databases. */
export class D1Api {
  constructor(private env: Env) {}

  private async call(path: string, init?: RequestInit) {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${this.env.CF_ACCOUNT_ID}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      const msg = body.errors?.map((e: any) => e.message).join('; ') || `HTTP ${res.status}`;
      throw new Error(`D1 API: ${msg}`);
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
