export type Env = {
  CONTROL_DB: D1Database;
  ASSETS: Fetcher;
  CF_ACCOUNT_ID: string;
  CF_API_TOKEN: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  OWNER_EMAILS?: string;
  /** Fine-grained PAT, Actions: write on GITHUB_REPO only. Used to trigger deploys of new tenants. */
  GITHUB_TOKEN?: string;
  /** "owner/repo" */
  GITHUB_REPO?: string;
  GITHUB_REF?: string;
  /** Local dev only (.dev.vars). Ignored unless the request host is localhost. */
  DEV_OWNER_EMAIL?: string;
};

export type AppEnv = { Bindings: Env; Variables: { ownerEmail: string } };

export const nowSec = () => Math.floor(Date.now() / 1000);

/** WITA (UTC+8) calendar date for a unix-seconds timestamp. */
export const witaDate = (sec: number) => new Date((sec + 8 * 3600) * 1000).toISOString().slice(0, 10);

/** Unix seconds for 23:59:59 WITA on a YYYY-MM-DD date, or null if invalid. */
export const endOfDayWita = (date: string): number | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const ms = Date.parse(`${date}T23:59:59+08:00`);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
};
