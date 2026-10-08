export class ApiError extends Error {}

/** JSON fetch against the owner-panel Worker. 207 (partial provisioning) is not an error. */
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok && res.status !== 207) throw new ApiError(body.error || `HTTP ${res.status}`);
  return body.data as T;
}
