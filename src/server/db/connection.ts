import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

// Type for Cloudflare D1 database binding
export type Database = ReturnType<typeof createDatabase>;

/**
 * Create database connection
 * This function should be called with proper D1 binding
 */
export const createDatabase = (db: D1Database) => {
  return drizzle(db, { schema });
};

/**
 * Get database instance from context
 * This will be used in Elysia handlers
 */
export const getDatabase = (db: D1Database) => createDatabase(db);

// Export schema for use throughout the application
export { schema };