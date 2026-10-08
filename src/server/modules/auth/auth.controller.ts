import { verifyPassword, hashPassword } from '../../utils/crypto.utils';
import { Hono } from 'hono';
import { jwt } from 'hono/jwt';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { eq, leftJoin } from 'drizzle-orm';
import { users } from '../../db/schema/users.schema';
import { branches } from '../../db/schema/branches.schema';
import { createDatabase, type Database } from '../../db';
import { HTTP_STATUS } from '../../../shared/constants';
import { recordLoginEvent } from './login-events';

type Bindings = {
  DB: D1Database;
  STORAGE: R2Bucket;
  JWT_SECRET: string;
};

type Variables = {
  jwtPayload: {
    sub: string;
    email: string;
    role: string;
    branchId: string | null;
  };
};

const authRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

authRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

authRoutes.post('/login', async (c) => {
  try {
    const body = await c.req.json();
    const { email, password } = body;

    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        role: users.role,
        branchId: users.branchId,
        isActive: users.isActive,
        branchId_rel: branches.id,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      recordLoginEvent(c, { email, success: false, failureReason: 'invalid_credentials' });
      return c.json({
        success: false,
        error: 'Email atau password salah',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    if (!user.isActive) {
      recordLoginEvent(c, { email, userId: user.id, success: false, failureReason: 'inactive' });
      return c.json({
        success: false,
        error: 'Akun tidak aktif',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      recordLoginEvent(c, { email, userId: user.id, success: false, failureReason: 'invalid_credentials' });
      return c.json({
        success: false,
        error: 'Email atau password salah',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const branch = user.branchId_rel ? { id: user.branchId_rel, name: user.branchName } : undefined;

    const { sign } = await import('hono/jwt');
    const token = await sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
      },
      c.env.JWT_SECRET,
      'HS256' // Specify algorithm
    );

    recordLoginEvent(c, { email, userId: user.id, success: true });

    const isProduction = c.env.ENVIRONMENT === 'production';
    setCookie(c, 'auth_token', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'Lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return c.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          branchId: user.branchId,
          branch,
        },
        token,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

authRoutes.post('/logout', (c) => {
  try {
    deleteCookie(c, 'auth_token', { path: '/' });
    return c.json({
      success: true,
      message: 'Logout successful',
    });
  } catch (error) {
    console.error('Logout error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

authRoutes.get('/me', async (c) => {
  try {
    const token = getCookie(c, 'auth_token');

    if (!token) {
      return c.json({
        success: false,
        error: 'Unauthorized',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const { verify } = await import('hono/jwt');
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');

    if (!payload || !payload.sub) {
      return c.json({
        success: false,
        error: 'Token tidak valid',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const db = createDatabase(c.env.DB);
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        branchId: users.branchId,
        isActive: users.isActive,
        branchId_rel: branches.id,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.id, payload.sub as string))
      .limit(1);

    if (!user || !user.isActive) {
      return c.json({
        success: false,
        error: 'User tidak ditemukan atau tidak aktif',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const branch = user.branchId_rel ? { id: user.branchId_rel, name: user.branchName } : undefined;

    return c.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
        branch,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

authRoutes.post('/refresh', async (c) => {
  try {
    const token = getCookie(c, 'auth_token');

    if (!token) {
      return c.json({
        success: false,
        error: 'Unauthorized',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const { verify, sign } = await import('hono/jwt');
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');

    if (!payload || !payload.sub) {
      return c.json({
        success: false,
        error: 'Token tidak valid',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const db = createDatabase(c.env.DB);
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        branchId: users.branchId,
      })
      .from(users)
      .where(eq(users.id, payload.sub as string))
      .limit(1);

    if (!user) {
      return c.json({
        success: false,
        error: 'User tidak ditemukan',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const newToken = await sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
      },
      c.env.JWT_SECRET,
      'HS256' // Specify algorithm
    );

    setCookie(c, 'auth_token', newToken, {
      httpOnly: true,
      secure: false, // Set to false for development (localhost)
      sameSite: 'Lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return c.json({
      success: true,
      message: 'Token refreshed',
      data: { token: newToken },
    });
  } catch (error) {
    console.error('Refresh error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

authRoutes.post('/change-password', async (c) => {
  try {
    const token = getCookie(c, 'auth_token');
    if (!token) {
      return c.json({
        success: false,
        error: 'Unauthorized',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const { verify } = await import('hono/jwt');
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    if (!payload || !payload.sub) {
      return c.json({
        success: false,
        error: 'Token tidak valid',
        statusCode: HTTP_STATUS.UNAUTHORIZED,
      }, HTTP_STATUS.UNAUTHORIZED as any);
    }

    const body = await c.req.json();
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return c.json({
        success: false,
        error: 'Semua field wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    if (newPassword.length < 6) {
      return c.json({
        success: false,
        error: 'Password baru minimal 6 karakter',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const db = createDatabase(c.env.DB);
    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, payload.sub as string))
      .limit(1);

    if (!user) {
      return c.json({
        success: false,
        error: 'User tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    const isValid = await verifyPassword(currentPassword, user.passwordHash);
    if (!isValid) {
      return c.json({
        success: false,
        error: 'Password saat ini salah',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const newHash = await hashPassword(newPassword);
    await db.update(users).set({ passwordHash: newHash }).where(eq(users.id, user.id));

    return c.json({
      success: true,
      message: 'Password berhasil diubah',
    });
  } catch (error) {
    console.error('Change password error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { authRoutes };
