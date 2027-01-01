import { defineConfig } from 'drizzle-kit';
import { existsSync } from 'node:fs';

if (existsSync('.env')) {
  process.loadEnvFile();
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing in environment variables');
}
console.log('DATABASE_URL loaded:', Boolean(process.env.DATABASE_URL));
const parsed = new URL(databaseUrl);
console.log(
  `[DB Config] Loaded -> Host: ${parsed.host} | DB: ${parsed.pathname.slice(1)}`,
);

// Output: DATABASE_URL loaded: true
export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl,
  },
  strict: true,
  verbose: true,
});
