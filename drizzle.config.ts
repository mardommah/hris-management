import type { Config } from 'drizzle-kit';

export default {
  schema: './src/server/db/schema/*',
  out: './src/server/db/migrations',
  dialect: 'sqlite',
  dbCredentials: {
    url: 'file:./neohris-dev.db'
  },
  strict: true,
  verbose: true
} satisfies Config;