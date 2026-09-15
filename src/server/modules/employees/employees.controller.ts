import { Hono } from 'hono';
import { eq, and, sql, count, like, desc, inArray } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { employees } from '../../db/schema/employees.schema';
import { branches } from '../../db/schema/branches.schema';
import { leaveRequests } from '../../db/schema/leave-requests.schema';
import { leaveHistory } from '../../db/schema/leave-history.schema';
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
        sql`(${employees.fullName} LIKE ${'%' + search + '%'} OR ${employees.employeeCode} LIKE ${'%' + search + '%'} OR ${employees.email} LIKE ${'%' + search + '%'} OR ${branches.name} LIKE ${'%' + search + '%'} OR ${branches.code} LIKE ${'%' + search + '%'})`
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
      .leftJoin(branches, eq(employees.branchId, branches.id))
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
      gender, position, employmentStatus, joinDate, leaveQuota, isActive
    } = body;

    // Only superadmin can create employees
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Hanya superadmin yang dapat membuat karyawan',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    // Required field validation
    const missingFields: string[] = [];
    if (!branchId) missingFields.push('Cabang');
    if (!employeeCode) missingFields.push('NIK Karyawan');
    if (!fullName) missingFields.push('Nama Lengkap');
    if (!phone) missingFields.push('Telepon');
    if (!gender) missingFields.push('Gender');
    if (!position) missingFields.push('Posisi');
    if (!employmentStatus) missingFields.push('Status Karyawan');
    if (!joinDate) missingFields.push('Tanggal Masuk');

    if (missingFields.length > 0) {
      return c.json({
        success: false,
        error: `Field wajib belum diisi: ${missingFields.join(', ')}`,
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Email format validation (optional)
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return c.json({
          success: false,
          error: 'Format email tidak valid',
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    // Phone validation (numbers only)
    const phoneRegex = /^[0-9]+$/;
    if (!phoneRegex.test(phone)) {
      return c.json({
        success: false,
        error: 'Telepon hanya boleh berisi angka',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Input length validation
    const lengthErrors: string[] = [];
    if (employeeCode.length > 50) lengthErrors.push('NIK maksimal 50 karakter');
    if (fullName.length > 200) lengthErrors.push('Nama maksimal 200 karakter');
    if (email && email.length > 254) lengthErrors.push('Email maksimal 254 karakter');
    if (phone.length > 20) lengthErrors.push('Telepon maksimal 20 digit');
    if (position.length > 100) lengthErrors.push('Posisi maksimal 100 karakter');

    if (lengthErrors.length > 0) {
      return c.json({
        success: false,
        error: lengthErrors.join(', '),
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Validate employment status
    const validStatuses = ['pkwtt', 'pkwt', 'trainee', 'parttime'];
    if (!validStatuses.includes(employmentStatus)) {
      return c.json({
        success: false,
        error: 'Status karyawan tidak valid',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const finalLeaveQuota = leaveQuota || 12;

    // Check duplicate employee code
    const [existingCode] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.employeeCode, employeeCode))
      .limit(1);

    if (existingCode) {
      return c.json({
        success: false,
        error: 'NIK karyawan sudah digunakan',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    // Check duplicate email (only if email provided)
    if (email) {
      const [existingEmail] = await db
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.email, email))
        .limit(1);

      if (existingEmail) {
        return c.json({
          success: false,
          error: 'Email sudah digunakan oleh karyawan lain',
          statusCode: HTTP_STATUS.CONFLICT,
        }, HTTP_STATUS.CONFLICT as any);
      }
    }

    // Check branch exists
    const [branchExists] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, branchId))
      .limit(1);

    if (!branchExists) {
      return c.json({
        success: false,
        error: 'Cabang tidak ditemukan',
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
      email: email || null,
      phone,
      gender: gender as 'male' | 'female',
      position,
      employmentStatus: employmentStatus as any,
      joinDate: new Date(joinDate),
      leaveQuota: finalLeaveQuota,
      leaveUsed: 0,
      isActive: isActive !== undefined ? isActive : true,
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
        email: email || null,
        phone,
        gender,
        position,
        employmentStatus,
        joinDate: new Date(joinDate).toISOString(),
        leaveQuota: finalLeaveQuota,
        leaveUsed: 0,
        isActive: isActive !== undefined ? isActive : true,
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

// PUT /employees/:id - Update employee (superadmin only)
employeeRoutes.put('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');
    const body = await c.req.json();
    const { fullName, email, phone, gender, position, employmentStatus, joinDate, branchId, leaveQuota, isActive } = body;

    // Only superadmin can update employees
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Hanya superadmin yang dapat mengubah data karyawan',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    // Email format validation
    if (email !== undefined) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return c.json({
          success: false,
          error: 'Format email tidak valid',
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    // Phone validation (numbers only)
    if (phone !== undefined) {
      const phoneRegex = /^[0-9]+$/;
      if (!phoneRegex.test(phone)) {
        return c.json({
          success: false,
          error: 'Telepon hanya boleh berisi angka',
          statusCode: HTTP_STATUS.BAD_REQUEST,
        }, HTTP_STATUS.BAD_REQUEST as any);
      }
    }

    // Input length validation
    const lengthErrors: string[] = [];
    if (fullName !== undefined && fullName.length > 200) lengthErrors.push('Nama maksimal 200 karakter');
    if (email !== undefined && email.length > 254) lengthErrors.push('Email maksimal 254 karakter');
    if (phone !== undefined && phone.length > 20) lengthErrors.push('Telepon maksimal 20 digit');
    if (position !== undefined && position.length > 100) lengthErrors.push('Posisi maksimal 100 karakter');

    if (lengthErrors.length > 0) {
      return c.json({
        success: false,
        error: lengthErrors.join(', '),
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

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

    // Check duplicate email when updating
    if (email !== undefined) {
      const [existingEmail] = await db
        .select({ id: employees.id })
        .from(employees)
        .where(sql`${employees.email} = ${email} AND ${employees.id} != ${id}`)
        .limit(1);

      if (existingEmail) {
        return c.json({
          success: false,
          error: 'Email sudah digunakan oleh karyawan lain',
          statusCode: HTTP_STATUS.CONFLICT,
        }, HTTP_STATUS.CONFLICT as any);
      }
    }

    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (fullName !== undefined) updateData.fullName = fullName;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (gender !== undefined) updateData.gender = gender;
    if (position !== undefined) updateData.position = position;
    if (employmentStatus !== undefined) updateData.employmentStatus = employmentStatus;
    if (joinDate !== undefined) updateData.joinDate = new Date(joinDate);
    if (branchId !== undefined && payload.role === 'superadmin') updateData.branchId = branchId;
    if (leaveQuota !== undefined && payload.role === 'superadmin') updateData.leaveQuota = leaveQuota;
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

// DELETE /employees/:id - Delete employee (superadmin only)
employeeRoutes.delete('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');

    // Only superadmin can delete employees
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Hanya superadmin yang dapat menghapus karyawan',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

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

    // Cascade delete: leave_history -> leave_requests -> employee.
    // FK constraints use ON DELETE no action, so children must be removed first.
    const employeeLeaveIds = db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(eq(leaveRequests.employeeId, id));

    await db.batch([
      db.delete(leaveHistory).where(inArray(leaveHistory.leaveRequestId, employeeLeaveIds)),
      db.delete(leaveRequests).where(eq(leaveRequests.employeeId, id)),
      db.delete(employees).where(eq(employees.id, id)),
    ] as any);

    return c.json({
      success: true,
      message: 'Karyawan berhasil dihapus',
    });
  } catch (error) {
    console.error('Delete employee error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /employees/import - Import employees from CSV
// CSV accepts Indonesian and English labels for these enums
const GENDER_ALIASES: Record<string, 'male' | 'female'> = {
  male: 'male', m: 'male', l: 'male', pria: 'male', 'laki-laki': 'male', laki: 'male', 'laki laki': 'male',
  female: 'female', f: 'female', p: 'female', wanita: 'female', perempuan: 'female',
};

const EMPLOYMENT_STATUS_ALIASES: Record<string, 'pkwtt' | 'pkwt' | 'trainee' | 'parttime'> = {
  pkwtt: 'pkwtt', tetap: 'pkwtt', permanent: 'pkwtt',
  pkwt: 'pkwt', kontrak: 'pkwt', contract: 'pkwt',
  trainee: 'trainee', training: 'trainee', magang: 'trainee', internship: 'trainee',
  parttime: 'parttime', 'part time': 'parttime', 'part-time': 'parttime', paruhwaktu: 'parttime', 'paruh waktu': 'parttime',
};

const IS_ACTIVE_ALIASES: Record<string, boolean> = {
  aktif: true, active: true, '1': true, yes: true, ya: true, true: true,
  nonaktif: false, inactive: false, '0': false, no: false, tidak: false, false: false,
};

employeeRoutes.post('/import', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');

    // Only superadmin can import employees
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Hanya superadmin yang dapat mengimport karyawan',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const formData = await c.req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return c.json({
        success: false,
        error: 'File tidak ditemukan',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // File size limit (5MB)
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      return c.json({
        success: false,
        error: 'Ukuran file maksimum 5MB',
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
    const requiredHeaders = ['employee_code', 'full_name', 'phone', 'gender', 'position', 'employment_status', 'join_date', 'branch_code'];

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

    // Pre-fetch all branches (batch query)
    const allBranches = await db.select({ id: branches.id, code: branches.code }).from(branches);
    const branchMap = new Map(allBranches.map(b => [b.code, b.id]));

    // Pre-fetch all existing employee codes (batch query)
    const allEmployeeCodes = await db.select({ employeeCode: employees.employeeCode }).from(employees);
    const existingCodeSet = new Set(allEmployeeCodes.map(e => e.employeeCode));

    for (let i = 1; i < lines.length; i++) {
      try {
        const values = lines[i].split(',').map((v) => v.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        // Find branch by code (in-memory lookup)
        const branchId = branchMap.get(row.branch_code);
        if (!branchId) {
          errors.push({ row: i + 1, error: `Branch dengan kode ${row.branch_code} tidak ditemukan` });
          continue;
        }

        // Admin can only import employees to their own branch
        if (payload.role === 'admin' && payload.branchId && branchId !== payload.branchId) {
          errors.push({ row: i + 1, error: 'Admin hanya dapat mengimport karyawan ke cabang sendiri' });
          continue;
        }

        // Check duplicate employee code (in-memory lookup)
        if (existingCodeSet.has(row.employee_code)) {
          errors.push({ row: i + 1, error: `Kode karyawan ${row.employee_code} sudah ada` });
          continue;
        }

        const gender = GENDER_ALIASES[row.gender.toLowerCase()];
        if (!gender) {
          errors.push({ row: i + 1, error: `Gender "${row.gender}" tidak dikenali. Isi pria/wanita (atau male/female)` });
          continue;
        }

        const employmentStatus = EMPLOYMENT_STATUS_ALIASES[row.employment_status.toLowerCase()];
        if (!employmentStatus) {
          errors.push({ row: i + 1, error: `Status karyawan "${row.employment_status}" tidak dikenali. Isi pkwtt/pkwt/trainee/parttime` });
          continue;
        }

        const joinDate = new Date(row.join_date);
        if (isNaN(joinDate.getTime())) {
          errors.push({ row: i + 1, error: `Tanggal masuk "${row.join_date}" tidak valid. Pakai format YYYY-MM-DD` });
          continue;
        }

        // leave_quota is optional - blank falls back to the default 12 days
        let leaveQuota = 12;
        if (row.leave_quota) {
          const parsed = Number(row.leave_quota);
          if (!Number.isInteger(parsed) || parsed < 0) {
            errors.push({ row: i + 1, error: `Kuota cuti "${row.leave_quota}" tidak valid. Isi angka bulat >= 0` });
            continue;
          }
          leaveQuota = parsed;
        }

        // is_active is optional - defaults to true
        let isActive = true;
        if (row.is_active) {
          const normalized = row.is_active.toLowerCase().trim();
          if (normalized in IS_ACTIVE_ALIASES) {
            isActive = IS_ACTIVE_ALIASES[normalized];
          } else {
            errors.push({ row: i + 1, error: `Status keaktifan "${row.is_active}" tidak dikenali. Isi aktif/nonaktif (atau true/false)` });
            continue;
          }
        }

        // email is optional - validate format if provided
        const email = row.email?.trim() || null;
        if (email) {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(email)) {
            errors.push({ row: i + 1, error: `Format email "${email}" tidak valid` });
            continue;
          }
          // Check duplicate email against existing employees
          const [existingEmail] = await db
            .select({ id: employees.id })
            .from(employees)
            .where(eq(employees.email, email))
            .limit(1);
          if (existingEmail) {
            errors.push({ row: i + 1, error: `Email "${email}" sudah digunakan oleh karyawan lain` });
            continue;
          }
        }

        const id = crypto.randomUUID();
        const now = new Date();

        await db.insert(employees).values({
          id,
          branchId: branchId,
          employeeCode: row.employee_code,
          fullName: row.full_name,
          email,
          phone: row.phone,
          gender,
          position: row.position,
          employmentStatus,
          joinDate,
          leaveQuota,
          leaveUsed: 0,
          isActive,
          createdAt: now,
          updatedAt: now,
        });

        // Add to set to prevent duplicates within the same file
        existingCodeSet.add(row.employee_code);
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
