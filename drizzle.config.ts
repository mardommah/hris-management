import type { Config } from 'drizzle-kit';

export default {
  schema: './src/server/db/schema/*',
  out: './src/server/db/migrations',
  dialect: 'sqlite',
  driver: 'd1',
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    databaseId: '5a3f5d40-0d3b-4f4d-b55c-79b139ec251c',
    apiToken: process.env.CLOUDFLARE_API_TOKEN || '',
  },
  strict: true,
  verbose: true
} satisfies Config;