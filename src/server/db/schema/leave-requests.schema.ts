import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import { employees } from './employees.schema';
import { branches } from './branches.schema';
import { users } from './users.schema';
import { leaveHistory } from './leave-history.schema';

// Leave status enum
export const leaveStatusEnum = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = typeof leaveStatusEnum[number];

// Leave requests table
export const leaveRequests = sqliteTable('leave_requests', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: text('employee_id').references(() => employees.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  startDate: integer('start_date', { mode: 'timestamp' }).notNull(),
  endDate: integer('end_date', { mode: 'timestamp' }).notNull(),
  totalDays: integer('total_days').notNull(),
  reason: text('reason').notNull(),
  status: text('status', { enum: leaveStatusEnum }).notNull().default('pending'),
  submittedAt: integer('submitted_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  reviewedAt: integer('reviewed_at', { mode: 'timestamp' }),
  reviewedBy: text('reviewed_by').references(() => users.id),
  rejectionReason: text('rejection_reason'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  employeeIdIdx: uniqueIndex('leave_requests_employee_id_idx').on(table.employeeId),
  branchIdIdx: uniqueIndex('leave_requests_branch_id_idx').on(table.branchId),
  statusIdx: uniqueIndex('leave_requests_status_idx').on(table.status),
  datesIdx: uniqueIndex('leave_requests_dates_idx').on(table.startDate, table.endDate),
  submittedAtIdx: uniqueIndex('leave_requests_submitted_at_idx').on(table.submittedAt),
  employeeIdStatusIdx: uniqueIndex('leave_requests_employee_id_status_idx').on(table.employeeId, table.status),
  branchIdStatusIdx: uniqueIndex('leave_requests_branch_id_status_idx').on(table.branchId, table.status),
  startDateStatusIdx: uniqueIndex('leave_requests_start_date_status_idx').on(table.startDate, table.status),
}));

// Leave request relations
export const leaveRequestsRelations = relations(leaveRequests, ({ one, many }) => ({
  employee: one(employees, {
    fields: [leaveRequests.employeeId],
    references: [employees.id],
  }),
  branch: one(branches, {
    fields: [leaveRequests.branchId],
    references: [branches.id],
  }),
  reviewer: one(users, {
    fields: [leaveRequests.reviewedBy],
    references: [users.id],
    relationName: 'reviewed_by',
  }),
  history: many(leaveHistory),
}));

// Leave request types for TypeScript
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type NewLeaveRequest = typeof leaveRequests.$inferInsert;

// Leave request with employee and branch data
export type LeaveRequestWithRelations = LeaveRequest & {
  employee?: typeof employees.$inferSelect;
  branch?: typeof branches.$inferSelect;
  reviewer?: typeof users.$inferSelect;
  history?: typeof leaveHistory.$inferSelect[];
};