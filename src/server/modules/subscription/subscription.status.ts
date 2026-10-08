import { systemSettings } from '../../db/schema/system-settings.schema';
import { createDatabase } from '../../db';
import { computeState, parseSettings, DEFAULT_SETTINGS, type SubscriptionSettings, type SubscriptionState } from './subscription.rules';

export * from './subscription.rules';

const CACHE_TTL_MS = 30_000;

// Per-isolate cache so the status check doesn't add a D1 query to every request.
let cache: { settings: SubscriptionSettings; expiresAt: number } | null = null;

/**
 * Read subscription settings (cached 30s). Fails open: if D1 errors or the
 * table doesn't exist yet, returns DEFAULT_SETTINGS (active) so a DB outage is
 * never treated as "unpaid".
 */
export async function getSubscriptionState(d1: D1Database): Promise<SubscriptionState> {
  const now = Date.now();
  if (!cache || cache.expiresAt <= now) {
    let settings = DEFAULT_SETTINGS;
    try {
      const rows = await createDatabase(d1)
        .select({ key: systemSettings.key, value: systemSettings.value })
        .from(systemSettings);
      settings = parseSettings(rows);
    } catch (error) {
      console.error('Subscription settings read failed, failing open:', error);
    }
    cache = { settings, expiresAt: now + CACHE_TTL_MS };
  }
  return computeState(cache.settings, Math.floor(now / 1000));
}
