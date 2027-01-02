import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from './env.js';
import * as schema from '../db/schema/index.js';
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  ssl:
    env.NODE_ENV === 'production'
      ? env.DATABASE_SSL_CA
        ? {
            rejectUnauthorized: true,
            ca: env.DATABASE_SSL_CA.replace(/\\n/g, '\n'),
          }
        : { rejectUnauthorized: false }
      : undefined,
});
export const db = drizzle({ client: pool, schema });
export { pool };
