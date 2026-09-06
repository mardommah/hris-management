import type { Config } from 'drizzle-kit';

export default {
  schema: './src/server/db/schema/*',
  out: './src/server/db/migrations',
  dialect: 'sqlite',
  driver: 'd1',
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    databaseId: '2f05be00-1d6e-4fe3-82a1-cb293dc53fd7',
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
  },
  strict: true,
  verbose: true
} satisfies Config;