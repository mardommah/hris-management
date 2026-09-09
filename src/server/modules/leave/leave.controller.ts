import { Hono } from 'hono';
import { eq, and, sql, count, desc } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { employees } from '../../db/schema/employees.schema';
import { branches } from '../../db/schema/branches.schema';
import { leaveRequests } from '../../db/schema/leave-requests.schema';
import { leaveHistory } from '../../db/schema/leave-history.schema';
import { users } from '../../db/schema/users.schema';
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

const leaveRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

leaveRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

// GET /leaves - List leave requests (paginated)
leaveRoutes.get('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const search = c.req.query('search') || '';
    const status = c.req.query('status') || '';
    const branchId = c.req.query('branchId') || '';
    const employeeId = c.req.query('employeeId') || '';
    const sortBy = c.req.query('sortBy') || 'submittedAt';
    const sortOrder = c.req.query('sortOrder') || 'desc';
    const startDate = c.req.query('startDate') || '';
    const endDate = c.req.query('endDate') || '';
    const offset = (page - 1) * limit;

    const conditions = [];

    if (payload.role === 'admin' && payload.branchId) {
      conditions.push(eq(leaveRequests.branchId, payload.branchId));
    } else if (branchId) {
      conditions.push(eq(leaveRequests.branchId, branchId));
    }

    if (search) {
      conditions.push(
        sql`(${employees.fullName} LIKE ${'%' + search + '%'} OR ${employees.employeeCode} LIKE ${'%' + search + '%'})`
      );
    }

    if (status) {
      conditions.push(eq(leaveRequests.status, status as any));
    }

    if (employeeId) {
      conditions.push(eq(leaveRequests.employeeId, employeeId));
    }

    if (startDate) {
      conditions.push(sql`${leaveRequests.startDate} >= ${new Date(startDate).getTime()}`);
    }

    if (endDate) {
      conditions.push(sql`${leaveRequests.endDate} <= ${new Date(endDate).getTime()}`);
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await db
      .select({ total: count() })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .where(where);

    const total = totalResult?.total || 0;

    const orderClause = sortBy === 'startDate'
      ? sortOrder === 'asc' ? sql`${leaveRequests.startDate} ASC` : desc(leaveRequests.startDate)
      : sortOrder === 'asc' ? sql`${leaveRequests.submittedAt} ASC` : desc(leaveRequests.submittedAt);

    const leaveList = await db
      .select({
        id: leaveRequests.id,
        employeeId: leaveRequests.employeeId,
        branchId: leaveRequests.branchId,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        totalDays: leaveRequests.totalDays,
        reason: leaveRequests.reason,
        status: leaveRequests.status,
        submittedAt: leaveRequests.submittedAt,
        reviewedAt: leaveRequests.reviewedAt,
        reviewedBy: leaveRequests.reviewedBy,
        rejectionReason: leaveRequests.rejectionReason,
        createdAt: leaveRequests.createdAt,
        updatedAt: leaveRequests.updatedAt,
        employeeName: employees.fullName,
        employeePosition: employees.position,
        branchName: branches.name,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .innerJoin(branches, eq(leaveRequests.branchId, branches.id))
      .where(where)
      .orderBy(orderClause)
      .limit(limit)
      .offset(offset);

    const data = leaveList.map((l) => ({
      ...l,
      startDate: l.startDate instanceof Date ? l.startDate.toISOString() : new Date(l.startDate).toISOString(),
      endDate: l.endDate instanceof Date ? l.endDate.toISOString() : new Date(l.endDate).toISOString(),
      submittedAt: l.submittedAt instanceof Date ? l.submittedAt.toISOString() : new Date(l.submittedAt).toISOString(),
      reviewedAt: l.reviewedAt instanceof Date ? l.reviewedAt.toISOString() : l.reviewedAt ? new Date(l.reviewedAt).toISOString() : null,
      createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : new Date(l.createdAt).toISOString(),
      updatedAt: l.updatedAt instanceof Date ? l.updatedAt.toISOString() : new Date(l.updatedAt).toISOString(),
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
    console.error('List leaves error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// GET /leaves/:id - Get single leave request
leaveRoutes.get('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const id = c.req.param('id');

    const [leave] = await db
      .select({
        id: leaveRequests.id,
        employeeId: leaveRequests.employeeId,
        branchId: leaveRequests.branchId,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        totalDays: leaveRequests.totalDays,
        reason: leaveRequests.reason,
        status: leaveRequests.status,
        submittedAt: leaveRequests.submittedAt,
        reviewedAt: leaveRequests.reviewedAt,
        reviewedBy: leaveRequests.reviewedBy,
        rejectionReason: leaveRequests.rejectionReason,
        createdAt: leaveRequests.createdAt,
        updatedAt: leaveRequests.updatedAt,
        employeeName: employees.fullName,
        employeePosition: employees.position,
        branchName: branches.name,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .innerJoin(branches, eq(leaveRequests.branchId, branches.id))
      .where(eq(leaveRequests.id, id));

    if (!leave) {
      return c.json({
        success: false,
        error: 'Pengajuan cuti tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    const history = await db
      .select({
        id: leaveHistory.id,
        status: leaveHistory.status,
        notes: leaveHistory.notes,
        createdAt: leaveHistory.createdAt,
        changedBy: users.email,
      })
      .from(leaveHistory)
      .innerJoin(users, eq(leaveHistory.changedBy, users.id))
      .where(eq(leaveHistory.leaveRequestId, id))
      .orderBy(desc(leaveHistory.createdAt));

    return c.json({
      success: true,
      data: {
        ...leave,
        startDate: leave.startDate instanceof Date ? leave.startDate.toISOString() : new Date(leave.startDate).toISOString(),
        endDate: leave.endDate instanceof Date ? leave.endDate.toISOString() : new Date(leave.endDate).toISOString(),
        submittedAt: leave.submittedAt instanceof Date ? leave.submittedAt.toISOString() : new Date(leave.submittedAt).toISOString(),
        reviewedAt: leave.reviewedAt instanceof Date ? leave.reviewedAt.toISOString() : leave.reviewedAt ? new Date(leave.reviewedAt).toISOString() : null,
        createdAt: leave.createdAt instanceof Date ? leave.createdAt.toISOString() : new Date(leave.createdAt).toISOString(),
        updatedAt: leave.updatedAt instanceof Date ? leave.updatedAt.toISOString() : new Date(leave.updatedAt).toISOString(),
        history: history.map((h) => ({
          ...h,
          createdAt: h.createdAt instanceof Date ? h.createdAt.toISOString() : new Date(h.createdAt).toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error('Get leave error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// POST /leaves - Create leave request
leaveRoutes.post('/', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const body = await c.req.json();
    const { employeeId, startDate, endDate, reason } = body;

    if (!employeeId || !startDate || !endDate || !reason) {
      return c.json({
        success: false,
        error: 'Semua field wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Input length validation
    if (reason.length > 1000) {
      return c.json({
        success: false,
        error: 'Alasan cuti maksimal 1000 karakter',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [employee] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, employeeId))
      .limit(1);

    if (!employee) {
      return c.json({
        success: false,
        error: 'Karyawan tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    // Admin can only create leaves for employees in their own branch
    if (payload.role === 'admin' && payload.branchId && employee.branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat membuat pengajuan cuti untuk karyawan di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    // Add 1 day to end date so that date-only strings represent the full day
    // (prevents boundary bug where "2026-09-05" stored as UTC midnight
    // causes incorrect overlap detection with "2026-09-04")
    const endAdjusted = new Date(end);
    endAdjusted.setDate(endAdjusted.getDate() + 1);

    // Validate start date is not in the past
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (start < today) {
      return c.json({
        success: false,
        error: 'Tanggal mulai tidak boleh di masa lalu',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    if (end < start) {
      return c.json({
        success: false,
        error: 'Tanggal akhir tidak boleh sebelum tanggal mulai',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const diffTime = Math.abs(end.getTime() - start.getTime());
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const leaveRemaining = employee.leaveQuota - employee.leaveUsed;
    if (totalDays > leaveRemaining) {
      return c.json({
        success: false,
        error: `Kuota cuti tidak mencukupi. Sisa kuota: ${leaveRemaining} hari`,
        statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      }, HTTP_STATUS.UNPROCESSABLE_ENTITY as any);
    }

    // Check for overlapping approved leaves
    const [overlapping] = await db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.employeeId, employeeId),
          eq(leaveRequests.status, 'approved'),
          sql`${leaveRequests.startDate} < ${endAdjusted.getTime()}`,
          sql`${leaveRequests.endDate} > ${start.getTime()}`
        )
      )
      .limit(1);

    if (overlapping) {
      return c.json({
        success: false,
        error: 'Tanggal cuti bertumpuk dengan cuti yang sudah disetujui',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    // Check for pending leaves
    const [pendingLeave] = await db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.employeeId, employeeId),
          eq(leaveRequests.status, 'pending')
        )
      )
      .limit(1);

    if (pendingLeave) {
      return c.json({
        success: false,
        error: 'Karyawan masih memiliki pengajuan cuti yang pending',
        statusCode: HTTP_STATUS.CONFLICT,
      }, HTTP_STATUS.CONFLICT as any);
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db.insert(leaveRequests).values({
      id,
      employeeId,
      branchId: employee.branchId,
      startDate: start,
      endDate: end,
      totalDays,
      reason,
      status: 'pending',
      submittedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(leaveHistory).values({
      id: crypto.randomUUID(),
      leaveRequestId: id,
      status: 'submitted',
      changedBy: payload.sub,
      notes: 'Pengajuan cuti dibuat',
      createdAt: now,
    });

    return c.json({
      success: true,
      message: 'Pengajuan cuti berhasil dibuat',
      data: {
        id,
        employeeId,
        branchId: employee.branchId,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        totalDays,
        reason,
        status: 'pending',
        submittedAt: now.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error('Create leave error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /leaves/:id/approve - Approve leave request
leaveRoutes.put('/:id/approve', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const { notes } = body;

    const [leave] = await db
      .select()
      .from(leaveRequests)
      .where(eq(leaveRequests.id, id))
      .limit(1);

    if (!leave) {
      return c.json({
        success: false,
        error: 'Pengajuan cuti tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    if (leave.status !== 'pending') {
      return c.json({
        success: false,
        error: 'Hanya pengajuan cuti pending yang bisa disetujui',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Admin can only approve leaves in their own branch
    if (payload.role === 'admin' && payload.branchId && leave.branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat menyetujui pengajuan cuti di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const now = new Date();

    await db.update(leaveRequests).set({
      status: 'approved',
      reviewedAt: now,
      reviewedBy: payload.sub,
      updatedAt: now,
    }).where(eq(leaveRequests.id, id));

    await db.update(employees).set({
      leaveUsed: sql`${employees.leaveUsed} + ${leave.totalDays}`,
      updatedAt: now,
    }).where(eq(employees.id, leave.employeeId));

    await db.insert(leaveHistory).values({
      id: crypto.randomUUID(),
      leaveRequestId: id,
      status: 'approved',
      changedBy: payload.sub,
      notes: notes || 'Pengajuan cuti disetujui',
      createdAt: now,
    });

    return c.json({
      success: true,
      message: 'Pengajuan cuti disetujui',
    });
  } catch (error) {
    console.error('Approve leave error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /leaves/:id/reject - Reject leave request
leaveRoutes.put('/:id/reject', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');
    const body = await c.req.json();
    const { reason } = body;

    if (!reason) {
      return c.json({
        success: false,
        error: 'Alasan penolakan wajib diisi',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Input length validation
    if (reason.length > 1000) {
      return c.json({
        success: false,
        error: 'Alasan penolakan maksimal 1000 karakter',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const [leave] = await db
      .select()
      .from(leaveRequests)
      .where(eq(leaveRequests.id, id))
      .limit(1);

    if (!leave) {
      return c.json({
        success: false,
        error: 'Pengajuan cuti tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    if (leave.status !== 'pending') {
      return c.json({
        success: false,
        error: 'Hanya pengajuan cuti pending yang bisa ditolak',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    // Admin can only reject leaves in their own branch
    if (payload.role === 'admin' && payload.branchId && leave.branchId !== payload.branchId) {
      return c.json({
        success: false,
        error: 'Admin hanya dapat menolak pengajuan cuti di cabang sendiri',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const now = new Date();

    await db.update(leaveRequests).set({
      status: 'rejected',
      reviewedAt: now,
      reviewedBy: payload.sub,
      rejectionReason: reason,
      updatedAt: now,
    }).where(eq(leaveRequests.id, id));

    await db.insert(leaveHistory).values({
      id: crypto.randomUUID(),
      leaveRequestId: id,
      status: 'rejected',
      changedBy: payload.sub,
      notes: reason,
      createdAt: now,
    });

    return c.json({
      success: true,
      message: 'Pengajuan cuti ditolak',
    });
  } catch (error) {
    console.error('Reject leave error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// PUT /leaves/:id/cancel - Cancel leave request
leaveRoutes.put('/:id/cancel', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');

    const [leave] = await db
      .select()
      .from(leaveRequests)
      .where(eq(leaveRequests.id, id))
      .limit(1);

    if (!leave) {
      return c.json({
        success: false,
        error: 'Pengajuan cuti tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    if (leave.status !== 'pending') {
      return c.json({
        success: false,
        error: 'Hanya pengajuan cuti pending yang bisa dibatalkan',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const now = new Date();

    await db.update(leaveRequests).set({
      status: 'cancelled',
      updatedAt: now,
    }).where(eq(leaveRequests.id, id));

    await db.insert(leaveHistory).values({
      id: crypto.randomUUID(),
      leaveRequestId: id,
      status: 'cancelled',
      changedBy: payload.sub,
      notes: 'Pengajuan cuti dibatalkan',
      createdAt: now,
    });

    return c.json({
      success: true,
      message: 'Pengajuan cuti dibatalkan',
    });
  } catch (error) {
    console.error('Cancel leave error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

// DELETE /leaves/:id - Delete leave request permanently (superadmin only)
leaveRoutes.delete('/:id', async (c) => {
  try {
    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);
    const payload = (c as any).get('jwtPayload');
    const id = c.req.param('id');

    // Only superadmin can delete leave history
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Hanya superadmin yang dapat menghapus riwayat cuti',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const [leave] = await db
      .select()
      .from(leaveRequests)
      .where(eq(leaveRequests.id, id))
      .limit(1);

    if (!leave) {
      return c.json({
        success: false,
        error: 'Pengajuan cuti tidak ditemukan',
        statusCode: HTTP_STATUS.NOT_FOUND,
      }, HTTP_STATUS.NOT_FOUND as any);
    }

    // Approved leave already consumed quota - give it back before removing the record
    const statements: any[] = [];

    if (leave.status === 'approved') {
      statements.push(
        db.update(employees).set({
          leaveUsed: sql`MAX(${employees.leaveUsed} - ${leave.totalDays}, 0)`,
          updatedAt: new Date(),
        }).where(eq(employees.id, leave.employeeId))
      );
    }

    // leave_history FK uses ON DELETE no action, so children go first
    statements.push(db.delete(leaveHistory).where(eq(leaveHistory.leaveRequestId, id)));
    statements.push(db.delete(leaveRequests).where(eq(leaveRequests.id, id)));

    await db.batch(statements as any);

    return c.json({
      success: true,
      message: 'Riwayat cuti berhasil dihapus',
    });
  } catch (error) {
    console.error('Delete leave error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { leaveRoutes };
