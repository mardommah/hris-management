import { Hono } from 'hono';
import { eq, and, count, sql, desc } from 'drizzle-orm';
import { createDatabase, type Database } from '../../db';
import { employees } from '../../db/schema/employees.schema';
import { leaveRequests } from '../../db/schema/leave-requests.schema';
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

const dashboardRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

dashboardRoutes.use('*', async (c, next) => {
  const db = createDatabase(c.env.DB);
  c.set('db', db as any);
  await next();
});

dashboardRoutes.get('/superadmin', async (c) => {
  try {
    const payload = (c as any).get('jwtPayload');
    if (payload.role !== 'superadmin') {
      return c.json({
        success: false,
        error: 'Forbidden - Superadmin access required',
        statusCode: HTTP_STATUS.FORBIDDEN,
      }, HTTP_STATUS.FORBIDDEN as any);
    }

    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);

    // Total employees
    const [totalResult] = await db
      .select({
        total: count(),
        active: count(sql`CASE WHEN ${employees.isActive} = 1 THEN 1 END`),
        male: count(sql`CASE WHEN ${employees.gender} = 'male' THEN 1 END`),
        female: count(sql`CASE WHEN ${employees.gender} = 'female' THEN 1 END`),
        permanent: count(sql`CASE WHEN ${employees.employmentStatus} = 'pkwtt' THEN 1 END`),
        contract: count(sql`CASE WHEN ${employees.employmentStatus} = 'pkwt' THEN 1 END`),
        internship: count(sql`CASE WHEN ${employees.employmentStatus} = 'trainee' THEN 1 END`),
        parttime: count(sql`CASE WHEN ${employees.employmentStatus} = 'parttime' THEN 1 END`),
      })
      .from(employees);

    const totalEmployees = totalResult?.total || 0;
    const activeEmployees = totalResult?.active || 0;

    // Employees by branch
    const employeesByBranch = await db
      .select({
        branchId: branches.id,
        branchName: branches.name,
        total: count(),
        active: count(sql`CASE WHEN ${employees.isActive} = 1 THEN 1 END`),
      })
      .from(employees)
      .innerJoin(branches, eq(employees.branchId, branches.id))
      .groupBy(branches.id, branches.name);

    const employeesByBranchWithInactive = employeesByBranch.map((b) => ({
      ...b,
      inactive: b.total - b.active,
    }));

    // Today's leave summary
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [todayLeave] = await db
      .select({
        pending: count(sql`CASE WHEN ${leaveRequests.status} = 'pending' THEN 1 END`),
        approved: count(sql`CASE WHEN ${leaveRequests.status} = 'approved' THEN 1 END`),
        rejected: count(sql`CASE WHEN ${leaveRequests.status} = 'rejected' THEN 1 END`),
        total: count(),
      })
      .from(leaveRequests)
      .where(
        and(
          sql`${leaveRequests.startDate} >= ${today.getTime()}`,
          sql`${leaveRequests.startDate} < ${tomorrow.getTime()}`
        )
      );

    // Total pending leaves (all time)
    const [pendingResult] = await db
      .select({ pending: count() })
      .from(leaveRequests)
      .where(eq(leaveRequests.status, 'pending'));

    // Recent leave requests (last 5)
    const recentLeaves = await db
      .select({
        id: leaveRequests.id,
        employeeName: employees.fullName,
        branchName: branches.name,
        startDate: leaveRequests.startDate,
        totalDays: leaveRequests.totalDays,
        status: leaveRequests.status,
        submittedAt: leaveRequests.submittedAt,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .innerJoin(branches, eq(leaveRequests.branchId, branches.id))
      .orderBy(desc(leaveRequests.submittedAt))
      .limit(5);

    const recentLeaveRequests = recentLeaves.map((l) => ({
      ...l,
      startDate: l.startDate instanceof Date ? l.startDate.toISOString() : new Date(l.startDate).toISOString(),
      submittedAt: l.submittedAt instanceof Date ? l.submittedAt.toISOString() : new Date(l.submittedAt).toISOString(),
    }));

    return c.json({
      success: true,
      data: {
        dailyLeave: {
          date: today.toISOString(),
          pending: pendingResult?.pending || 0,
          approved: todayLeave?.approved || 0,
          rejected: todayLeave?.rejected || 0,
          total: todayLeave?.total || 0,
        },
        totalEmployees: {
          total: totalEmployees,
          active: activeEmployees,
          inactive: totalEmployees - activeEmployees,
          byGender: {
            male: totalResult?.male || 0,
            female: totalResult?.female || 0,
          },
          byEmploymentStatus: {
            pkwtt: totalResult?.permanent || 0,
            pkwt: totalResult?.contract || 0,
            trainee: totalResult?.internship || 0,
            parttime: totalResult?.parttime || 0,
          },
        },
        employeesByBranch: employeesByBranchWithInactive,
        recentLeaveRequests,
      },
    });
  } catch (error) {
    console.error('Superadmin dashboard error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

dashboardRoutes.get('/admin', async (c) => {
  try {
    const payload = (c as any).get('jwtPayload');
    const branchId = payload?.branchId;

    if (!branchId) {
      return c.json({
        success: false,
        error: 'Branch tidak ditemukan',
        statusCode: HTTP_STATUS.BAD_REQUEST,
      }, HTTP_STATUS.BAD_REQUEST as any);
    }

    const db: Database = (c as any).get('db') || createDatabase(c.env.DB);

    // Employees in this branch
    const branchEmployees = await db
      .select({
        employeeId: employees.id,
        employeeName: employees.fullName,
        position: employees.position,
        leaveQuota: employees.leaveQuota,
        leaveUsed: employees.leaveUsed,
      })
      .from(employees)
      .where(eq(employees.branchId, branchId));

    // Batch leave stats for all employees in branch (single query)
    const employeeIds = branchEmployees.map(e => e.employeeId);
    const allLeaveStats = employeeIds.length > 0 ? await db
      .select({
        employeeId: leaveRequests.employeeId,
        approved: count(sql`CASE WHEN ${leaveRequests.status} = 'approved' THEN 1 END`),
        rejected: count(sql`CASE WHEN ${leaveRequests.status} = 'rejected' THEN 1 END`),
        pending: count(sql`CASE WHEN ${leaveRequests.status} = 'pending' THEN 1 END`),
      })
      .from(leaveRequests)
      .where(sql`${leaveRequests.employeeId} IN ${employeeIds}`)
      .groupBy(leaveRequests.employeeId) : [];

    const leaveStatsMap = new Map(allLeaveStats.map(s => [s.employeeId, s]));

    const employeesSummary = branchEmployees.map((emp) => {
      const leaveStats = leaveStatsMap.get(emp.employeeId);
      return {
        ...emp,
        leaveRemaining: emp.leaveQuota - emp.leaveUsed,
        approved: leaveStats?.approved || 0,
        rejected: leaveStats?.rejected || 0,
        pending: leaveStats?.pending || 0,
      };
    });

    // Total pending leaves for this branch
    const [pendingResult] = await db
      .select({ pending: count() })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.status, 'pending'), eq(leaveRequests.branchId, branchId)));

    // Recent leaves for this branch
    const recentLeaves = await db
      .select({
        id: leaveRequests.id,
        employeeId: leaveRequests.employeeId,
        employeeName: employees.fullName,
        position: employees.position,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        totalDays: leaveRequests.totalDays,
        status: leaveRequests.status,
        submittedAt: leaveRequests.submittedAt,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .where(eq(leaveRequests.branchId, branchId))
      .orderBy(desc(leaveRequests.submittedAt))
      .limit(5);

    const recentLeaveData = recentLeaves.map((l) => ({
      ...l,
      startDate: l.startDate instanceof Date ? l.startDate.toISOString() : new Date(l.startDate).toISOString(),
      endDate: l.endDate instanceof Date ? l.endDate.toISOString() : new Date(l.endDate).toISOString(),
      submittedAt: l.submittedAt instanceof Date ? l.submittedAt.toISOString() : new Date(l.submittedAt).toISOString(),
    }));

    return c.json({
      success: true,
      data: {
        recentLeaves: recentLeaveData,
        employeesSummary,
        pendingLeaveCount: pendingResult?.pending || 0,
      },
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    return c.json({
      success: false,
      error: 'Internal server error',
      statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    }, HTTP_STATUS.INTERNAL_SERVER_ERROR as any);
  }
});

export { dashboardRoutes };
