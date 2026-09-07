import { Hono } from 'hono';
import { eq, and, sql, count, like, desc } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { employees } from '../../db/schema/employees.schema';
import { branches } from '../../db/schema/branches.schema';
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

const employeeRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

employeeRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

// GET /employees - List employees (paginated)
employeeRoutes.get('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const search = c.req.query('search') || '';
    const isActive = c.req.query('isActive');
    const branchId = c.req.query('branchId') || '';
    const gender = c.req.query('gender') || '';
    const employmentStatus = c.req.query('employmentStatus') || '';
    const offset = (page - 1) * limit;

    const conditions = [];

    // Admin can only see their branch
    if (payload.role === 'admin' && payload.branchId) {
      conditions.push(eq(employees.branchId, payload.branchId));
    } else if (branchId) {
      conditions.push(eq(employees.branchId, branchId));
    }

    if (search) {
      conditions.push(
        sql`(${employees.fullName} LIKE ${'%' + search + '%'} OR ${employees.employeeCode} LIKE ${'%' + search + '%'} OR ${employees.email} LIKE ${'%' + search + '%'})`
      );
    }

    if (isActive !== null && isActive !== undefined && isActive !== '') {
      conditions.push(eq(employees.isActive, isActive === 'true'));
    }

    if (gender) {
      conditions.push(eq(employees.gender, gender as 'male' | 'female'));
    }

    if (employmentStatus) {
      conditions.push(eq(employees.employmentStatus, employmentStatus as 'permanent' | 'contract' | 'internship'));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await db
      .select({ total: count() })
      .from(employees)
      .where(where);

    const total = totalResult?.total || 0;

    const employeeList = await db
      .select({
        id: employees.id,
        branchId: employees.branchId,
        employeeCode: employees.employeeCode,
        fullName: employees.fullName,
        email: employees.email,
        phone: employees.phone,
        gender: employees.gender,
        position: employees.position,
        employmentStatus: employees.employmentStatus,
        joinDate: employees.joinDate,
        leaveQuota: employees.leaveQuota,
        leaveUsed: employees.leaveUsed,
        isActive: employees.isActive,
        createdAt: employees.createdAt,
        updatedAt: employees.updatedAt,
        branchName: branches.name,
      })
      .from(employees)
      .leftJoin(branches, eq(employees.branchId, branches.id))
      .where(where)
      .orderBy(desc(employees.createdAt))
      .limit(limit)
      .offset(offset);

    const data = employeeList.map((e) => ({
      ...e,
      joinDate: e.joinDate instanceof Date ? e.joinDate.toISOString() : new Date(e.joinDate).toISOString(),
      createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : new Date(e.createdAt).toISOString(),
      updatedAt: e.updatedAt instanceof Date ? e.updatedAt.toISOString() : new Date(e.updatedAt).toISOString(),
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
    console.error('List employees error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// GET /employees/:id - Get single employee
employeeRoutes.get('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');

    const [employee] = await db
      .select({
        id: employees.id,
        branchId: employees.branchId,
        employeeCode: employees.employeeCode,
        fullName: employees.fullName,
        email: employees.email,
        phone: employees.phone,
        gender: employees.gender,
        position: employees.position,
        employmentStatus: employees.employmentStatus,
        joinDate: employees.joinDate,
        leaveQuota: employees.leaveQuota,
        leaveUsed: employees.leaveUsed,
        isActive: employees.isActive,
        createdAt: employees.createdAt,
        updatedAt: employees.updatedAt,
        branchName: branches.name,
      })
      .from(employees)
      .leftJoin(branches, eq(employees.branchId, branches.id))
      .where(eq(employees.id, id));

    if (!employee) {
      return c.json({
        success: false,
        error: 'Karyawan tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    return c.json({
      success: true,
      data: {
        ...employee,
        joinDate: employee.joinDate instanceof Date ? employee.joinDate.toISOString() : new Date(employee.joinDate).toISOString(),
        createdAt: employee.createdAt instanceof Date ? employee.createdAt.toISOString() : new Date(employee.createdAt).toISOString(),
        updatedAt: employee.updatedAt instanceof Date ? employee.updatedAt.toISOString() : new Date(employee.updatedAt).toISOString(),
      },
    });
  } catch (error) {
    console.error('Get employee error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /employees - Create employee
employeeRoutes.post('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const body = await c.req.json();
    const {
      branchId, employeeCode, fullName, email, phone,
      gender, position, employmentStatus, joinDate, leaveQuota
    } = body;

    if (!branchId || !employeeCode || !fullName || !email || !phone || !gender || !position || !employmentStatus || !joinDate) {
      return c.json({
        success: false,
        error: 'Semua field wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Admin can only create employees in their own branch
    if (payload.role === 'admin' && payload.branchId && branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat membuat karyawan di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    // Admin cannot set leave quota, use default
    const finalLeaveQuota = payload.role === 'admin' ? 12 : (leaveQuota || 12);

    const [existingCode] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.employeeCode, employeeCode))
      .limit(1);

    if (existingCode) {
      return c.json({
        success: false,
        error: 'Kode karyawan sudah digunakan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const [existingEmail] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.email, email))
      .limit(1);

    if (existingEmail) {
      return c.json({
        success: false,
        error: 'Email sudah digunakan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const [branchExists] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, branchId))
      .limit(1);

    if (!branchExists) {
      return c.json({
        success: false,
        error: 'Branch tidak ditemukan',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db.insert(employees).values({
      id,
      branchId,
      employeeCode,
      fullName,
      email,
      phone,
      gender: gender as 'male' | 'female',
      position,
      employmentStatus: employmentStatus as 'permanent' | 'contract' | 'internship',
      joinDate: new Date(joinDate),
      leaveQuota: leaveQuota || 12,
      leaveUsed: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    return c.json({
      success: true,
      message: 'Karyawan berhasil dibuat',
      data: {
        id,
        branchId,
        employeeCode,
        fullName,
        email,
        phone,
        gender,
        position,
        employmentStatus,
        joinDate: new Date(joinDate).toISOString(),
      leaveQuota: finalLeaveQuota,
        leaveUsed: 0,
        isActive: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error('Create employee error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /employees/:id - Update employee
employeeRoutes.put('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');
    const body = await c.req.json();
    const { fullName, phone, position, leaveQuota, isActive } = body;

    const [existing] = await db
      .select({ id: employees.id, branchId: employees.branchId })
      .from(employees)
      .where(eq(employees.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Karyawan tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    // Admin can only update employees in their own branch
    if (payload.role === 'admin' && payload.branchId && existing.branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat mengupdate karyawan di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (fullName !== undefined) updateData.fullName = fullName;
    if (phone !== undefined) updateData.phone = phone;
    if (position !== undefined) updateData.position = position;
    if (leaveQuota !== undefined) updateData.leaveQuota = leaveQuota;
    if (isActive !== undefined) updateData.isActive = isActive;

    await db.update(employees).set(updateData).where(eq(employees.id, id));

    return c.json({
      success: true,
      message: 'Karyawan berhasil diupdate',
    });
  } catch (error) {
    console.error('Update employee error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// DELETE /employees/:id - Delete employee
employeeRoutes.delete('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');

    const [existing] = await db
      .select({ id: employees.id, branchId: employees.branchId })
      .from(employees)
      .where(eq(employees.id, id))
      .limit(1);

    if (!existing) {
      return c.json({
        success: false,
        error: 'Karyawan tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    // Admin can only delete employees in their own branch
    if (payload.role === 'admin' && payload.branchId && existing.branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat menghapus karyawan di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    await db.delete(employees).where(eq(employees.id, id));

    return c.json({
      success: true,
      message: 'Karyawan berhasil dihapus',
    });
  } catch (error) {
    console.error('Delete employee error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /employees/import - Import employees from CSV
employeeRoutes.post('/import', async (c) => {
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
    const lines = text.split('\n').filter((l) => l.trim());

    if (lines.length < 2) {
      return c.json({
        success: false,
        error: 'File kosong atau format tidak valid',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const requiredHeaders = ['employee_code', 'full_name', 'email', 'phone', 'gender', 'position', 'employment_status', 'join_date', 'branch_code'];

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

    for (let i = 1; i < lines.length; i++) {
      try {
        const values = lines[i].split(',').map((v) => v.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        // Find branch by code
        const [branch] = await db
          .select({ id: branches.id })
          .from(branches)
          .where(eq(branches.code, row.branch_code))
          .limit(1);

        if (!branch) {
          errors.push({ row: i + 1, error: `Branch dengan kode ${row.branch_code} tidak ditemukan` });
          continue;
        }

        // Admin can only import employees to their own branch
        if (payload.role === 'admin' && payload.branchId && branch.id !== payload.branchId) {
          errors.push({ row: i + 1, error: 'Admin hanya dapat mengimport karyawan ke cabang sendiri' });
          continue;
        }

        // Check duplicate employee code
        const [existingCode] = await db
          .select({ id: employees.id })
          .from(employees)
          .where(eq(employees.employeeCode, row.employee_code))
          .limit(1);

        if (existingCode) {
          errors.push({ row: i + 1, error: `Kode karyawan ${row.employee_code} sudah ada` });
          continue;
        }

        const id = crypto.randomUUID();
        const now = new Date();

        await db.insert(employees).values({
          id,
          branchId: branch.id,
          employeeCode: row.employee_code,
          fullName: row.full_name,
          email: row.email,
          phone: row.phone,
          gender: row.gender as 'male' | 'female',
          position: row.position,
          employmentStatus: row.employment_status as 'permanent' | 'contract' | 'internship',
          joinDate: new Date(row.join_date),
          leaveQuota: 12,
          leaveUsed: 0,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });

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
    console.error('Import employees error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { employeeRoutes };
