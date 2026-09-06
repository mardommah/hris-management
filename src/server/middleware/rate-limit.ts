import { RATE_LIMIT } from '@/shared/constants';

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const store: RateLimitStore = {};

const getClientId = (request: Request): string => {
  const cfConnectingIp = request.headers.get('CF-Connecting-IP');
  const xForwardedFor = request.headers.get('X-Forwarded-For');
  const remoteAddr = request.headers.get('CF-IPCountry') || 'unknown';
  
  return cfConnectingIp || xForwardedFor?.split(',')[0] || remoteAddr;
};

export const rateLimit = async (c: any, next: any) => {
  const clientId = getClientId(c.req.raw);
  const now = Date.now();
  const windowMs = RATE_LIMIT.WINDOW_MS;
  
  if (!store[clientId]) {
    store[clientId] = {
      count: 0,
      resetTime: now + windowMs,
    };
  }
  
  const clientData = store[clientId];
  
  if (now > clientData.resetTime) {
    clientData.count = 0;
    clientData.resetTime = now + windowMs;
  }
  
  if (clientData.count >= RATE_LIMIT.MAX_REQUESTS) {
    const retryAfter = Math.ceil((clientData.resetTime - now) / 1000);
    
    return c.json({
      success: false,
      error: 'Rate limit exceeded',
      statusCode: 429,
      retryAfter,
      maxRequests: RATE_LIMIT.MAX_REQUESTS,
      window: '15 minutes',
    }, 429 as any, {
      'Retry-After': retryAfter.toString(),
      'X-RateLimit-Limit': RATE_LIMIT.MAX_REQUESTS.toString(),
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': clientData.resetTime.toString(),
    });
  }
  
  clientData.count++;
  
  const remaining = Math.max(0, RATE_LIMIT.MAX_REQUESTS - clientData.count);
  
  c.header('X-RateLimit-Limit', RATE_LIMIT.MAX_REQUESTS.toString());
  c.header('X-RateLimit-Remaining', remaining.toString());
  c.header('X-RateLimit-Reset', clientData.resetTime.toString());
  
  await next();
};
