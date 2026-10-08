import type { MiddlewareHandler } from 'hono';
import { Jwt } from 'hono/utils/jwt';
import type { AppEnv } from './env';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/**
 * Cloudflare Access guard. Fails closed: missing config, missing or invalid
 * Cf-Access-Jwt-Assertion → 403. Verifies signature (team JWKS), audience,
 * issuer and expiry — never trusts the plain email header alone.
 */
export const requireOwner: MiddlewareHandler<AppEnv> = async (c, next) => {
  const env = c.env;

  if (env.DEV_OWNER_EMAIL && LOCAL_HOSTS.has(new URL(c.req.url).hostname)) {
    c.set('ownerEmail', env.DEV_OWNER_EMAIL);
    return next();
  }

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return c.text('Owner panel belum dikonfigurasi (ACCESS_TEAM_DOMAIN / ACCESS_AUD kosong).', 503);
  }

  const token = c.req.header('Cf-Access-Jwt-Assertion');
  if (!token) return c.text('Forbidden', 403);

  const team = env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  let email: string | undefined;
  try {
    const payload = await Jwt.verifyWithJwks(
      token,
      {
        jwks_uri: `https://${team}/cdn-cgi/access/certs`,
        allowedAlgorithms: ['RS256'],
        verification: { aud: env.ACCESS_AUD, iss: `https://${team}` },
      },
      { cf: { cacheTtl: 3600, cacheEverything: true } } as RequestInit,
    );
    email = typeof payload.email === 'string' ? payload.email.toLowerCase() : undefined;
  } catch (error) {
    console.error('Access JWT verification failed:', error);
    return c.text('Forbidden', 403);
  }

  if (!email) return c.text('Forbidden', 403);

  const allow = (env.OWNER_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allow.length > 0 && !allow.includes(email)) return c.text('Forbidden', 403);

  c.set('ownerEmail', email);
  return next();
};
