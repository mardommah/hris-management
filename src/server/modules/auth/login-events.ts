import { eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { createDatabase } from '../../db';
import { loginEvents, type LoginFailureReason } from '../../db/schema/login-events.schema';
import { users } from '../../db/schema/users.schema';

interface LoginEventInput {
  email: string;
  userId?: string | null;
  success: boolean;
  failureReason?: LoginFailureReason;
}

/**
 * Record a login attempt without delaying the response. Logging failures
 * (e.g. migration not applied yet) are swallowed — they must never break login.
 */
export function recordLoginEvent(c: Context<{ Bindings: { DB: D1Database } }>, input: LoginEventInput) {
  const req = c.req.raw;
  const cf = (req as any).cf as { country?: string } | undefined;
  const db = createDatabase(c.env.DB);

  const work = (async () => {
    const now = new Date();
    await db.insert(loginEvents).values({
      email: String(input.email ?? '').slice(0, 255),
      userId: input.userId ?? null,
      success: input.success,
      failureReason: input.failureReason ?? null,
      ip: req.headers.get('CF-Connecting-IP'),
      country: cf?.country ?? null,
      userAgent: req.headers.get('User-Agent')?.slice(0, 500) ?? null,
      createdAt: now,
    });
    if (input.success && input.userId) {
      await db.update(users).set({ lastLoginAt: now }).where(eq(users.id, input.userId));
    }
  })().catch((error) => console.error('Failed to record login event:', error));

  try {
    c.executionCtx.waitUntil(work);
  } catch {
    // No ExecutionContext (e.g. tests) — the promise still runs.
  }
}
