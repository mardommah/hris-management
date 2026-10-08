import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users.schema';

export const loginFailureReasonEnum = ['invalid_credentials', 'inactive', 'suspended', 'read_only'] as const;
export type LoginFailureReason = typeof loginFailureReasonEnum[number];

// Login attempts (success and failure). user_id is SET NULL on delete so deleting
// an admin is not blocked by audit rows.
export const loginEvents = sqliteTable('login_events', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  email: text('email').notNull(),
  success: integer('success', { mode: 'boolean' }).notNull(),
  failureReason: text('failure_reason', { enum: loginFailureReasonEnum }),
  ip: text('ip'),
  country: text('country'),
  userAgent: text('user_agent'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
}, (table) => ({
  createdAtIdx: index('login_events_created_at_idx').on(table.createdAt),
  userIdIdx: index('login_events_user_id_idx').on(table.userId, table.createdAt),
}));

export type LoginEvent = typeof loginEvents.$inferSelect;
export type NewLoginEvent = typeof loginEvents.$inferInsert;
