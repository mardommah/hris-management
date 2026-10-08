import type { Context, Next } from 'hono';
import { getSubscriptionState } from '../modules/subscription/subscription.status';
import { recordLoginEvent } from '../modules/auth/login-events';

// Always reachable, whatever the subscription status.
const ALWAYS_ALLOWED = new Set(['/api', '/api/health', '/api/subscription', '/api/auth/logout']);
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Enforces tenant subscription status on /api/*:
 * - read_only: only reads + /api/auth/* (login, me, refresh) allowed → 402 SUBSCRIPTION_READ_ONLY
 * - suspended: everything blocked → 402 SUBSCRIPTION_EXPIRED, or 503 TENANT_SUSPENDED when suspended manually
 */
export const subscriptionGuard = async (c: Context<{ Bindings: { DB: D1Database } }>, next: Next) => {
  const path = c.req.path.replace(/\/+$/, '') || '/';
  if (ALWAYS_ALLOWED.has(path) || c.req.method === 'OPTIONS') return next();

  const state = await getSubscriptionState(c.env.DB);
  if (state.status === 'active') return next();

  if (state.status === 'read_only' && (READ_METHODS.has(c.req.method) || path.startsWith('/api/auth/'))) {
    return next();
  }

  if (path === '/api/auth/login' && c.req.method === 'POST') {
    const body = await c.req.json().catch(() => ({}));
    recordLoginEvent(c, { email: body?.email ?? '', success: false, failureReason: 'suspended' });
  }

  if (state.status === 'read_only') {
    return c.json({
      success: false,
      error: 'Masa langganan berakhir. Aplikasi dalam mode baca saja sampai langganan diperpanjang.',
      code: 'SUBSCRIPTION_READ_ONLY',
      statusCode: 402,
    }, 402);
  }

  if (state.manualOverride === 'suspended') {
    return c.json({
      success: false,
      error: state.suspendedReason || 'Layanan sedang dinonaktifkan. Hubungi administrator.',
      code: 'TENANT_SUSPENDED',
      statusCode: 503,
    }, 503);
  }

  return c.json({
    success: false,
    error: 'Langganan telah berakhir. Hubungi administrator untuk memperpanjang.',
    code: 'SUBSCRIPTION_EXPIRED',
    statusCode: 402,
  }, 402);
};
