import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import { branches } from './branches.schema';
import { leaveRequests } from './leave-requests.schema';
import { leaveHistory } from './leave-history.schema';

// User roles enum
export const roleEnum = ['superadmin', 'admin'] as const;
export type Role = typeof roleEnum[number];

// Users table
export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: roleEnum }).notNull(),
  branchId: text('branch_id').references(() => branches.id),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  lastLoginAt: integer('last_login_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  emailIdx: uniqueIndex('users_email_idx').on(table.email),
  roleIdx: index('users_role_idx').on(table.role),
  branchIdIdx: index('users_branch_id_idx').on(table.branchId),
}));

// User relations
export const usersRelations = relations(users, ({ one, many }) => ({
  branch: one(branches, {
    fields: [users.branchId],
    references: [branches.id],
  }),
  reviewedLeaveRequests: many(leaveRequests, { relationName: 'reviewed_by' }),
  leaveHistoryChanges: many(leaveHistory),
}));

// User types for TypeScript
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;