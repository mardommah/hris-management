import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// Key-value system settings. Written only by the owner panel via the D1 REST API;
// no tenant endpoint modifies this table.
// Keys: 'plan', 'period_end' (unix seconds), 'grace_days', 'manual_override' ('' | 'suspended'), 'suspended_reason'
export const systemSettings = sqliteTable('system_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
});

export type SystemSetting = typeof systemSettings.$inferSelect;
