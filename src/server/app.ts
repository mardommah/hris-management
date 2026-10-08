import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { corsMiddleware } from './middleware/cors';
import { authRoutes } from './modules/auth/auth.controller';
import { dashboardRoutes } from './modules/dashboard/dashboard.controller';
import { branchRoutes } from './modules/branches/branches.controller';
import { employeeRoutes } from './modules/employees/employees.controller';
import { leaveRoutes } from './modules/leave/leave.controller';
import { adminRoutes } from './modules/admins/admins.controller';
import { errorHandler } from './middleware/error-handler';
import { rateLimit } from './middleware/rate-limit';
import { subscriptionGuard } from './middleware/subscription-guard';
import { subscriptionRoutes, healthRoutes } from './modules/subscription/subscription.controller';

type Bindings = {
  DB: D1Database;
  JWT_SECRET: string;
  CORS_ORIGINS: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', corsMiddleware);
app.use('*', errorHandler);
app.use('/api/*', rateLimit);
app.use('/api/*', subscriptionGuard);

app.get('/api', (c) => {
  return c.json({
    status: 'ok',
    message: 'NeoHRIS API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

app.route('/api/auth', authRoutes);
app.route('/api/health', healthRoutes);
app.route('/api/subscription', subscriptionRoutes);

const protectedRoutes = new Hono<{ Bindings: Bindings }>();

protectedRoutes.use('*', async (c, next) => {
  const token = getCookie(c, 'auth_token');
  
  if (!token) {
    return c.json({
      success: false,
      error: 'Unauthorized - No token provided',
      statusCode: 401,
    }, 401);
  }

  try {
    const { verify } = await import('hono/jwt');
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    c.set('jwtPayload', payload as any);
    await next();
  } catch (error) {
    console.error('JWT verification error:', error);
    return c.json({
      success: false,
      error: 'Unauthorized - Invalid token',
      statusCode: 401,
    }, 401);
  }
});

protectedRoutes.route('/api/dashboard', dashboardRoutes);
protectedRoutes.route('/api/branches', branchRoutes);
protectedRoutes.route('/api/employees', employeeRoutes);
protectedRoutes.route('/api/leaves', leaveRoutes);

// Superadmin-only guard
const superadminGuard = async (c: any, next: any) => {
  const payload = c.get('jwtPayload');
  if (payload?.role !== 'superadmin') {
    return c.json({
      success: false,
      error: 'Forbidden - Superadmin access required',
      statusCode: 403,
    }, 403);
  }
  await next();
};

protectedRoutes.use('/api/admins', superadminGuard);
protectedRoutes.use('/api/admins/*', superadminGuard);
protectedRoutes.use('/api/branches', superadminGuard);
protectedRoutes.use('/api/branches/*', superadminGuard);
protectedRoutes.route('/api/admins', adminRoutes);

app.route('/', protectedRoutes);

app.notFound((c) => {
  return c.json({ success: false, error: 'Not Found' }, 404);
});

export default app;
