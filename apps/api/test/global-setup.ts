import { execSync } from 'node:child_process';
import { testDatabaseUrl } from './test-database.js';

/**
 * Brings the test database up to date once per e2e run, without destroying
 * anything: `migrate deploy` creates the database if needed and applies any
 * pending migrations, and the seed is idempotent. Each test file removes the
 * rows it creates.
 */
export default function setup() {
  // Both: prisma.config.ts prefers DATABASE_URL_UNPOOLED, which a .env pulled
  // from Vercel would set to the deployed database.
  const env = { ...process.env, DATABASE_URL: testDatabaseUrl(), DATABASE_URL_UNPOOLED: testDatabaseUrl() };
  execSync('prisma migrate deploy', { env, stdio: 'inherit' });
  execSync('prisma db seed', { env, stdio: 'inherit' });
}
