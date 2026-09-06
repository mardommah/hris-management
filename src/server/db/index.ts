import { drizzle as drizzleD1 } from 'drizzle-orm/d1';
import * as schema from './schema';

export type Database = ReturnType<typeof createDatabase>;

/**
 * Create database connection from D1 binding
 */
export function createDatabase(db: D1Database) {
  return drizzleD1(db, { schema });
}

/**
 * Get database from Cloudflare env binding
 */
export function getDatabaseFromEnv(env: { DB: D1Database }) {
  return createDatabase(env.DB);
}

export { schema };
