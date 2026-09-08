import { RATE_LIMIT } from '@/shared/constants';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const store = new Map<string, RateLimitEntry>();

// Cleanup expired entries every 5 minutes to prevent memory leak
const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;
  for (const [key, entry] of store) {
    if (now > entry.resetTime) {
      store.delete(key);
    }
  }
}

const getClientId = (request: Request): string => {
  const cfConnectingIp = request.headers.get('CF-Connecting-IP');
  const xForwardedFor = request.headers.get('X-Forwarded-For');
  return cfConnectingIp || xForwardedFor?.split(',')[0]?.trim() || 'unknown';
};

export const rateLimit = async (c: any, next: any) => {
  cleanup();

  const clientId = getClientId(c.req.raw);
  const now = Date.now();
  const windowMs = RATE_LIMIT.WINDOW_MS;

  let entry = store.get(clientId);

  if (!entry || now > entry.resetTime) {
    entry = { count: 0, resetTime: now + windowMs };
    store.set(clientId, entry);
  }

  entry.count++;

  if (entry.count > RATE_LIMIT.MAX_REQUESTS) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);

    return c.json({
      success: false,
      error: 'Terlalu banyak request. Coba lagi nanti.',
      statusCode: 429,
      retryAfter,
    }, 429 as any, {
      'Retry-After': retryAfter.toString(),
      'X-RateLimit-Limit': RATE_LIMIT.MAX_REQUESTS.toString(),
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': entry.resetTime.toString(),
    });
  }

  const remaining = Math.max(0, RATE_LIMIT.MAX_REQUESTS - entry.count);

  c.header('X-RateLimit-Limit', RATE_LIMIT.MAX_REQUESTS.toString());
  c.header('X-RateLimit-Remaining', remaining.toString());
  c.header('X-RateLimit-Reset', entry.resetTime.toString());

  await next();
};
