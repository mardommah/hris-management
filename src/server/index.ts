import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { jwt } from 'hono/jwt';
import { getCookie } from 'hono/cookie';
import { authRoutes } from './modules/auth/auth.controller';
import { dashboardRoutes } from './modules/dashboard/dashboard.controller';
import { branchRoutes } from './modules/branches/branches.controller';
import { employeeRoutes } from './modules/employees/employees.controller';
import { leaveRoutes } from './modules/leave/leave.controller';
import { errorHandler } from './middleware/error-handler';
import { rateLimit } from './middleware/rate-limit';

type Bindings = {
  DB: D1Database;
  STORAGE: R2Bucket;
  JWT_SECRET: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', cors({
  origin: ['http://localhost:5173'],
  credentials: true,
}));

app.use('*', errorHandler);
app.use('/auth/*', rateLimit);

app.get('/', (c) => {
  return c.json({
    status: 'ok',
    message: 'NeoHRIS API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

app.route('/auth', authRoutes);

// Protected routes with JWT middleware
const protectedRoutes = new Hono<{ Bindings: Bindings }>();

// Custom JWT middleware that reads from cookie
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

protectedRoutes.route('/dashboard', dashboardRoutes);
protectedRoutes.route('/branches', branchRoutes);
protectedRoutes.route('/employees', employeeRoutes);
protectedRoutes.route('/leaves', leaveRoutes);

app.route('/', protectedRoutes);

app.notFound((c) => {
  return c.json({ success: false, error: 'Not Found' }, 404);
});

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
