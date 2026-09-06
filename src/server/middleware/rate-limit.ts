import { Elysia } from 'elysia';
import { RATE_LIMIT } from '@/shared/constants';

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

// Simple in-memory store for rate limiting
// In production, consider using Cloudflare KV or Redis
const store: RateLimitStore = {};

/**
 * Rate limiting middleware
 * Limits requests to RATE_LIMIT.MAX_REQUESTS per RATE_LIMIT.WINDOW_MS
 */
export const rateLimit = () => {
  return new Elysia().beforeHandle(({ request }: { request: Request }) => {
    const clientId = getClientId(request);
    const now = Date.now();
    const windowMs = RATE_LIMIT.WINDOW_MS;
    
    // Initialize or get client data
    if (!store[clientId]) {
      store[clientId] = {
        count: 0,
        resetTime: now + windowMs,
      };
    }
    
    const clientData = store[clientId];
    
    // Reset if window has passed
    if (now > clientData.resetTime) {
      clientData.count = 0;
      clientData.resetTime = now + windowMs;
    }
    
    // Check if limit exceeded
    if (clientData.count >= RATE_LIMIT.MAX_REQUESTS) {
      const retryAfter = Math.ceil((clientData.resetTime - now) / 1000);
      
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Rate limit exceeded',
          statusCode: 429,
          retryAfter,
          maxRequests: RATE_LIMIT.MAX_REQUESTS,
          window: '15 minutes',
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': retryAfter.toString(),
            'X-RateLimit-Limit': RATE_LIMIT.MAX_REQUESTS.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': clientData.resetTime.toString(),
          },
        }
      );
    }
    
    // Increment count
    clientData.count++;
    
    // Set rate limit headers
    const remaining = Math.max(0, RATE_LIMIT.MAX_REQUESTS - clientData.count);
    
    return {
      headers: {
        'X-RateLimit-Limit': RATE_LIMIT.MAX_REQUESTS.toString(),
        'X-RateLimit-Remaining': remaining.toString(),
        'X-RateLimit-Reset': clientData.resetTime.toString(),
      },
    };
  });
};

/**
 * Get client identifier for rate limiting
 * Uses IP address in production, random ID in development
 */
const getClientId = (request: Request): string => {
  // In Cloudflare Workers, use request.cf?.country or request.headers.get('CF-Connecting-IP')
  // For development, use a random identifier
  const cfConnectingIp = request.headers.get('CF-Connecting-IP');
  const xForwardedFor = request.headers.get('X-Forwarded-For');
  const remoteAddr = request.headers.get('CF-IPCountry') || 'unknown';
  
  return cfConnectingIp || xForwardedFor?.split(',')[0] || remoteAddr;
};

/**
 * Cleanup old entries from store periodically
 */
const cleanupStore = () => {
  const now = Date.now();
  const threshold = now - RATE_LIMIT.WINDOW_MS * 2; // Keep entries for 2 windows
  
  Object.keys(store).forEach(key => {
    if (store[key].resetTime < threshold) {
      delete store[key];
    }
  });
};

// Run cleanup every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupStore, 5 * 60 * 1000);
}

export default rateLimit;