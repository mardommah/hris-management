import { Hono } from 'hono';
import { sql } from 'drizzle-orm';
import { createDatabase } from '../../db';
import { getSubscriptionState } from './subscription.status';

type Bindings = { DB: D1Database };

const toIso = (sec: number | null) => (sec === null ? null : new Date(sec * 1000).toISOString());

// Public: used by the tenant frontend (banner / block page) and the owner panel probe.
export const subscriptionRoutes = new Hono<{ Bindings: Bindings }>();

subscriptionRoutes.get('/', async (c) => {
  const s = await getSubscriptionState(c.env.DB);
  return c.json({
    success: true,
    data: {
      plan: s.plan,
      status: s.status,
      periodEnd: toIso(s.periodEnd),
      graceEndsAt: toIso(s.graceEndsAt),
      daysLeft: s.daysLeft,
      reason: s.status === 'suspended' && s.manualOverride === 'suspended' ? s.suspendedReason : null,
    },
  });
});

export const healthRoutes = new Hono<{ Bindings: Bindings }>();

healthRoutes.get('/', async (c) => {
  let db: 'ok' | 'error' = 'ok';
  try {
    await createDatabase(c.env.DB).run(sql`SELECT 1`);
  } catch (error) {
    console.error('Health check DB error:', error);
    db = 'error';
  }
  const { status } = await getSubscriptionState(c.env.DB);
  return c.json({ api: 'ok', db, status }, db === 'ok' ? 200 : 503);
});
