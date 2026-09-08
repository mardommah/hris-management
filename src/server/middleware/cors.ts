const DEFAULT_ORIGINS = ['https://skage-hris.pages.dev', 'http://localhost:5173', 'http://localhost:3000'];

const CORS_HEADERS = {
  ALLOW_METHODS: 'GET, POST, PUT, DELETE, OPTIONS',
  ALLOW_HEADERS: 'Content-Type, Authorization',
  EXPOSE_HEADERS: 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
  MAX_AGE: '86400',
};

export const corsMiddleware = async (c: any, next: any) => {
  const origin = c.req.header('Origin');

  const envOrigins = (c.env?.CORS_ORIGINS || '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);

  const allowed = envOrigins.length > 0 ? envOrigins : DEFAULT_ORIGINS;

  if (origin && allowed.includes(origin)) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Vary', 'Origin');
  } else if (origin) {
    c.header('Access-Control-Allow-Origin', allowed[0]);
    c.header('Vary', 'Origin');
  }

  c.header('Access-Control-Allow-Credentials', 'true');
  c.header('Access-Control-Allow-Methods', CORS_HEADERS.ALLOW_METHODS);
  c.header('Access-Control-Allow-Headers', CORS_HEADERS.ALLOW_HEADERS);
  c.header('Access-Control-Expose-Headers', CORS_HEADERS.EXPOSE_HEADERS);
  c.header('Access-Control-Max-Age', CORS_HEADERS.MAX_AGE);

  if (c.req.method === 'OPTIONS') {
    return c.text(null, 204);
  }

  await next();
};
