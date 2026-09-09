import { Hono } from 'hono';
import { eq, sql, count, like, desc, and } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { users } from '../../db/schema/users.schema';
import { branches } from '../../db/schema/branches.schema';
import { leaveRequests } from '../../db/schema/leave-requests.schema';
import { leaveHistory } from '../../db/schema/leave-history.schema';
import { hashPassword } from '../../utils/crypto.utils';
import { HTTP_STATUS } from '../../../shared/constants';

type Bindings = {
  DB: D1Database;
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

const adminRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

adminRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

// GET /admins - List admins (paginated)
adminRoutes.get('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '10');
    const search = c.req.query('search') || '';
    const branchId = c.req.query('branchId') || '';
    const isActive = c.req.query('isActive');
    const offset = (page - 1) * limit;

    const conditions = [sql`${users.role} IN ('admin', 'superadmin')`];
    if (search) {
      conditions.push(
        sql`(${users.email} LIKE ${'%' + search + '%'})`
      );
    }
    if (branchId) {
      conditions.push(eq(users.branchId, branchId));
    }
    if (isActive !== null && isActive !== undefined && isActive !== '') {
      conditions.push(eq(users.isActive, isActive === 'true'));
    }

    const where = and(...conditions);

    const [totalResult] = await db
      .select({ total: count() })
      .from(users)
      .where(where);

    const total = totalResult?.total || 0;

    const adminList = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        branchId: users.branchId,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const data = adminList.map((a) => ({
      ...a,
      createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : new Date(a.createdAt).toISOString(),
      updatedAt: a.updatedAt instanceof Date ? a.updatedAt.toISOString() : new Date(a.updatedAt).toISOString(),
    }));

    return c.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('List admins error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// GET /admins/:id - Get single admin
adminRoutes.get('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');

    const [admin] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        branchId: users.branchId,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        branchName: branches.name,
      })
      .from(users)
      .leftJoin(branches, eq(users.branchId, branches.id))
      .where(eq(users.id, id))
      .limit(1);

    if (!admin) {
      return c.json({
        success: false,
        error: 'Admin tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    return c.json({
      success: true,
      data: {
        ...admin,
        createdAt: admin.createdAt instanceof Date ? admin.createdAt.toISOString() : new Date(admin.createdAt).toISOString(),
        updatedAt: admin.updatedAt instanceof Date ? admin.updatedAt.toISOString() : new Date(admin.updatedAt).toISOString(),
      },
    });
  } catch (error) {
    console.error('Get admin error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /admins - Create admin
adminRoutes.post('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const body = await c.req.json();
    const { email, password, role, branchId } = body;

    if (!email || !password) {
      return c.json({
        success: false,
        error: 'Email dan password wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return c.json({
        success: false,
        error: 'Format email tidak valid',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Input length validation
    if (email.length > 254 || password.length > 128) {
      return c.json({
        success: false,
        error: 'Input melebihi batas maksimum',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    if (password.length < 6) {
      return c.json({
        success: false,
        error: 'Password minimal 6 karakter',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const validRoles = ['admin', 'superadmin'];
    if (role && !validRoles.includes(role)) {
      return c.json({
        success: false,
        error: 'Role tidak valid',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return c.json({
        success: false,
        error: 'Email sudah digunakan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const id = crypto.randomUUID();
    const now = new Date();
    const passwordHash = await hashPassword(password);

    await db.insert(users).values({
      id,
      email,
      passwordHash,
      role: role || 'admin',
      branchId: branchId || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    return c.json({
      success: true,
      message: 'Admin berhasil dibuat',
      data: {
        id,
        email,
        role: role || 'admin',
        branchId: branchId || null,
        isActive: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error('Create admin error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /admins/:id - Update admin
adminRoutes.put('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');
    const payload = (c as any).get('jwtPayload');
    const body = await c.req.json();
    const { email, role, branchId, isActive, password } = body;

    // Cannot change own role
    if (id === payload?.sub && role !== undefined && role !== payload?.role) {
      return c.json({
        success: false,
        error: 'Tidak dapat mengubah role sendiri',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [existing] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Admin tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    // Prevent demoting the last superadmin
    if (existing.role === 'superadmin' && role !== undefined && role !== 'superadmin') {
      const [superadminCount] = await db
        .select({ total: count() })
        .from(users)
        .where(eq(users.role, 'superadmin'));

      if (superadminCount && superadminCount.total <= 1) {
        return c.json({
          success: false,
          error: 'Tidak dapat mengubah role superadmin terakhir',
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    if (email) {
      const [emailTaken] = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`${users.email} = ${email} AND ${users.id} != ${id}`)
        .limit(1);
      if (emailTaken) {
        return c.json({
          success: false,
          error: 'Email sudah digunakan',
          statusCode: HTTP_STATUS.CONFLICT,
        }, HTTP_STATUS.CONFLICT as any);
      }
    }

    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (email !== undefined) updateData.email = email;
    if (role !== undefined) updateData.role = role;
    if (branchId !== undefined) updateData.branchId = branchId || null;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (password && password.length >= 6) {
      updateData.passwordHash = await hashPassword(password);
    }

    await db.update(users).set(updateData).where(eq(users.id, id));

    return c.json({
      success: true,
      message: 'Admin berhasil diupdate',
    });
  } catch (error) {
    console.error('Update admin error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// DELETE /admins/:id - Delete admin
adminRoutes.delete('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');
    const payload = (c as any).get('jwtPayload');

    if (id === payload?.sub) {
      return c.json({
        success: false,
        error: 'Tidak dapat menghapus akun sendiri',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [existing] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Admin tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    if (existing.role === 'superadmin') {
      const [superadminCount] = await db
        .select({ total: count() })
        .from(users)
        .where(eq(users.role, 'superadmin'));

      if (superadminCount && superadminCount.total <= 1) {
        return c.json({
          success: false,
          error: 'Tidak dapat menghapus superadmin terakhir',
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    // branches.created_by, leave_requests.reviewed_by and leave_history.changed_by are FKs
    // to users.id with ON DELETE no action - deleting a user that owns any of them fails at
    // the DB level, and the two NOT NULL ones cannot be nulled out without losing the audit trail.
    const [branchCount] = await db
      .select({ total: count() })
      .from(branches)
      .where(eq(branches.createdBy, id));

    const [reviewCount] = await db
      .select({ total: count() })
      .from(leaveRequests)
      .where(eq(leaveRequests.reviewedBy, id));

    const [historyCount] = await db
      .select({ total: count() })
      .from(leaveHistory)
      .where(eq(leaveHistory.changedBy, id));

    const refs: string[] = [];
    if (branchCount && branchCount.total > 0) refs.push(`${branchCount.total} cabang`);
    if (reviewCount && reviewCount.total > 0) refs.push(`${reviewCount.total} review cuti`);
    if (historyCount && historyCount.total > 0) refs.push(`${historyCount.total} riwayat cuti`);

    if (refs.length > 0) {
      return c.json({
        success: false,
        code: 'HAS_REFERENCES',
        error: `Akun ini tercatat di ${refs.join(', ')} sehingga tidak bisa dihapus permanen. Nonaktifkan akun agar riwayat tetap utuh`,
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    await db.delete(users).where(eq(users.id, id));

    return c.json({
      success: true,
      message: 'Admin berhasil dihapus',
    });
  } catch (error) {
    console.error('Delete admin error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { adminRoutes };
