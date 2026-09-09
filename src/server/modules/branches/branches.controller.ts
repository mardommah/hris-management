import { Hono } from 'hono';
import { eq, and, sql, count, like, desc } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { branches } from '../../db/schema/branches.schema';
import { employees } from '../../db/schema/employees.schema';
import { users } from '../../db/schema/users.schema';
import { leaveRequests } from '../../db/schema/leave-requests.schema';
import { HTTP_STATUS } from '../../../shared/constants';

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

const branchRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

branchRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

// GET /branches - List branches (paginated)
branchRoutes.get('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const search = c.req.query('search') || '';
    const isActive = c.req.query('isActive');
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) {
      conditions.push(
        sql`(${branches.name} LIKE ${'%' + search + '%'} OR ${branches.code} LIKE ${'%' + search + '%'})`
      );
    }
    if (isActive !== null && isActive !== undefined && isActive !== '') {
      conditions.push(eq(branches.isActive, isActive === 'true'));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await db
      .select({ total: count() })
      .from(branches)
      .where(where);

    const total = totalResult?.total || 0;

    const branchList = await db
      .select({
        id: branches.id,
        name: branches.name,
        code: branches.code,
        address: branches.address,
        phone: branches.phone,
        isActive: branches.isActive,
        createdAt: branches.createdAt,
        updatedAt: branches.updatedAt,
        createdBy: branches.createdBy,
        employeeCount: count(employees.id),
      })
      .from(branches)
      .leftJoin(employees, eq(branches.id, employees.branchId))
      .where(where)
      .groupBy(branches.id)
      .orderBy(desc(branches.createdAt))
      .limit(limit)
      .offset(offset);

    const data = branchList.map((b) => ({
      ...b,
      createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : new Date(b.createdAt).toISOString(),
      updatedAt: b.updatedAt instanceof Date ? b.updatedAt.toISOString() : new Date(b.updatedAt).toISOString(),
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
    console.error('List branches error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// GET /branches/:id - Get single branch
branchRoutes.get('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');

    const [branch] = await db
      .select({
        id: branches.id,
        name: branches.name,
        code: branches.code,
        address: branches.address,
        phone: branches.phone,
        isActive: branches.isActive,
        createdAt: branches.createdAt,
        updatedAt: branches.updatedAt,
        createdBy: branches.createdBy,
        employeeCount: count(employees.id),
      })
      .from(branches)
      .leftJoin(employees, eq(branches.id, employees.branchId))
      .where(eq(branches.id, id))
      .groupBy(branches.id);

    if (!branch) {
      return c.json({
        success: false,
        error: 'Branch tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    return c.json({
      success: true,
      data: {
        ...branch,
        createdAt: branch.createdAt instanceof Date ? branch.createdAt.toISOString() : new Date(branch.createdAt).toISOString(),
        updatedAt: branch.updatedAt instanceof Date ? branch.updatedAt.toISOString() : new Date(branch.updatedAt).toISOString(),
      },
    });
  } catch (error) {
    console.error('Get branch error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /branches - Create branch
branchRoutes.post('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const body = await c.req.json();
    const { name, code, address, phone } = body;

    if (!name || !code || !address || !phone) {
      return c.json({
        success: false,
        error: 'Semua field wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Input length validation
    if (name.length > 200 || code.length > 50 || address.length > 500 || phone.length > 20) {
      return c.json({
        success: false,
        error: 'Input melebihi batas maksimum',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [existing] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.code, code))
      .limit(1);

    if (existing) {
      return c.json({
        success: false,
        error: 'Kode branch sudah digunakan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db.insert(branches).values({
      id,
      name,
      code,
      address,
      phone,
      isActive: true,
      createdBy: payload.sub,
      createdAt: now,
      updatedAt: now,
    });

    return c.json({
      success: true,
      message: 'Branch berhasil dibuat',
      data: {
        id,
        name,
        code,
        address,
        phone,
        isActive: true,
        employeeCount: 0,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        createdBy: payload.sub,
      },
    });
  } catch (error) {
    console.error('Create branch error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /branches/:id - Update branch
branchRoutes.put('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');
    const body = await c.req.json();
    const { name, address, phone, isActive } = body;

    const [existing] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Branch tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (name !== undefined) updateData.name = name;
    if (address !== undefined) updateData.address = address;
    if (phone !== undefined) updateData.phone = phone;
    if (isActive !== undefined) updateData.isActive = isActive;

    await db.update(branches).set(updateData).where(eq(branches.id, id));

    return c.json({
      success: true,
      message: 'Branch berhasil diupdate',
    });
  } catch (error) {
    console.error('Update branch error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// DELETE /branches/:id - Delete branch
branchRoutes.delete('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');

    const [existing] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Branch tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    const [empCount] = await db
      .select({ total: count() })
      .from(employees)
      .where(eq(employees.branchId, id));

    if (empCount && empCount.total > 0) {
      return c.json({
        success: false,
        error: 'Tidak dapat menghapus branch yang masih memiliki karyawan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    // users.branch_id and leave_requests.branch_id are FKs with ON DELETE no action,
    // so any leftover row makes the delete fail with a raw FK error
    const [userCount] = await db
      .select({ total: count() })
      .from(users)
      .where(eq(users.branchId, id));

    if (userCount && userCount.total > 0) {
      return c.json({
        success: false,
        error: 'Tidak dapat menghapus branch yang masih memiliki akun admin. Pindahkan atau hapus admin tersebut dulu',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const [leaveCount] = await db
      .select({ total: count() })
      .from(leaveRequests)
      .where(eq(leaveRequests.branchId, id));

    if (leaveCount && leaveCount.total > 0) {
      return c.json({
        success: false,
        error: 'Tidak dapat menghapus branch yang masih memiliki riwayat cuti. Hapus riwayat cuti cabang ini dulu',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    await db.delete(branches).where(eq(branches.id, id));

    return c.json({
      success: true,
      message: 'Branch berhasil dihapus',
    });
  } catch (error) {
    console.error('Delete branch error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /branches/import - Import branches from CSV
branchRoutes.post('/import', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const formData = await c.req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return c.json({
        success: false,
        error: 'File tidak ditemukan',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const text = await file.text();
    // '#' lines are the guidance/sample rows shipped in the downloadable template
    const lines = text.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));

    if (lines.length < 2) {
      return c.json({
        success: false,
        error: 'File kosong atau format tidak valid',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const requiredHeaders = ['name', 'code', 'address', 'phone'];

    for (const required of requiredHeaders) {
      if (!headers.includes(required)) {
        return c.json({
          success: false,
          error: `Header tidak ditemukan: ${required}`,
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    const errors: any[] = [];
    let imported = 0;

    // Pre-fetch all existing branch codes (batch query)
    const allBranchCodes = await db.select({ code: branches.code }).from(branches);
    const existingCodeSet = new Set(allBranchCodes.map(b => b.code));

    for (let i = 1; i < lines.length; i++) {
      try {
        const values = lines[i].split(',').map((v) => v.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        if (!row.name || !row.code) {
          errors.push({ row: i + 1, error: 'Nama dan kode wajib diisi' });
          continue;
        }

        if (existingCodeSet.has(row.code)) {
          errors.push({ row: i + 1, error: `Kode branch ${row.code} sudah ada` });
          continue;
        }

        const id = crypto.randomUUID();
        const now = new Date();

        await db.insert(branches).values({
          id,
          name: row.name,
          code: row.code,
          address: row.address || '',
          phone: row.phone || '',
          isActive: true,
          createdBy: payload.sub,
          createdAt: now,
          updatedAt: now,
        });

        // Add to set to prevent duplicates within the same file
        existingCodeSet.add(row.code);
        imported++;
      } catch (e: any) {
        errors.push({ row: i + 1, error: e.message || 'Gagal import baris' });
      }
    }

    return c.json({
      success: true,
      message: `Import selesai: ${imported} berhasil, ${errors.length} gagal`,
      data: { imported, errors },
    });
  } catch (error) {
    console.error('Import branches error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { branchRoutes };
