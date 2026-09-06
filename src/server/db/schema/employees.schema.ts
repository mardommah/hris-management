import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import { branches } from './branches.schema';
import { leaveRequests } from './leave-requests.schema';

// Gender enum
export const genderEnum = ['male', 'female'] as const;
export type Gender = typeof genderEnum[number];

// Employment status enum
export const employmentStatusEnum = ['permanent', 'contract', 'internship'] as const;
export type EmploymentStatus = typeof employmentStatusEnum[number];

// Employees table
export const employees = sqliteTable('employees', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  employeeCode: text('employee_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  gender: text('gender', { enum: genderEnum }).notNull(),
  position: text('position').notNull(),
  employmentStatus: text('employment_status', { enum: employmentStatusEnum }).notNull(),
  joinDate: integer('join_date', { mode: 'timestamp' }).notNull(),
  leaveQuota: integer('leave_quota').notNull().default(12),
  leaveUsed: integer('leave_used').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  employeeCodeIdx: uniqueIndex('employees_employee_code_idx').on(table.employeeCode),
  emailIdx: uniqueIndex('employees_email_idx').on(table.email),
  branchIdIdx: uniqueIndex('employees_branch_id_idx').on(table.branchId),
  isActiveIdx: uniqueIndex('employees_is_active_idx').on(table.isActive),
  branchIdIsActiveIdx: uniqueIndex('employees_branch_id_is_active_idx').on(table.branchId, table.isActive),
}));

// Employee relations
export const employeesRelations = relations(employees, ({ one, many }) => ({
  branch: one(branches, {
    fields: [employees.branchId],
    references: [branches.id],
  }),
  leaveRequests: many(leaveRequests),
}));

// Employee types for TypeScript
export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;

// Employee with computed leave remaining
export type EmployeeWithLeave = Employee & {
  leaveRemaining: number;
};