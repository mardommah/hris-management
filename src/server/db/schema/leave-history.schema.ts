import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import { leaveRequests } from './leave-requests.schema';
import { users } from './users.schema';

// History status enum
export const historyStatusEnum = ['submitted', 'approved', 'rejected', 'cancelled', 'edited'] as const;
export type HistoryStatus = typeof historyStatusEnum[number];

// Leave history table
export const leaveHistory = sqliteTable('leave_history', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  leaveRequestId: text('leave_request_id').references(() => leaveRequests.id).notNull(),
  status: text('status', { enum: historyStatusEnum }).notNull(),
  changedBy: text('changed_by').references(() => users.id).notNull(),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  leaveRequestIdIdx: uniqueIndex('leave_history_leave_request_id_idx').on(table.leaveRequestId),
  createdAtIdx: uniqueIndex('leave_history_created_at_idx').on(table.createdAt),
}));

// Leave history relations
export const leaveHistoryRelations = relations(leaveHistory, ({ one }) => ({
  leaveRequest: one(leaveRequests, {
    fields: [leaveHistory.leaveRequestId],
    references: [leaveRequests.id],
  }),
  changedByUser: one(users, {
    fields: [leaveHistory.changedBy],
    references: [users.id],
    relationName: 'history_changed_by',
  }),
}));

// Leave history types for TypeScript
export type LeaveHistory = typeof leaveHistory.$inferSelect;
export type NewLeaveHistory = typeof leaveHistory.$inferInsert;