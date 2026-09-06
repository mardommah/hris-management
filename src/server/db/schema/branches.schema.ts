import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import { users } from './users.schema';
import { employees } from './employees.schema';
import { leaveRequests } from './leave-requests.schema';

// Branches table
export const branches = sqliteTable('branches', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  createdBy: text('created_by').references(() => users.id).notNull(),
}, (table) => ({
  codeIdx: uniqueIndex('branches_code_idx').on(table.code),
  isActiveIdx: index('branches_is_active_idx').on(table.isActive),
}));

// Branch relations
export const branchesRelations = relations(branches, ({ one, many }) => ({
  creator: one(users, {
    fields: [branches.createdBy],
    references: [users.id],
    relationName: 'branch_creator',
  }),
  admins: many(users, {
    relationName: 'branch_admins',
  }),
  employees: many(employees),
  leaveRequests: many(leaveRequests),
}));

// Branch types for TypeScript
export type Branch = typeof branches.$inferSelect;
export type NewBranch = typeof branches.$inferInsert;