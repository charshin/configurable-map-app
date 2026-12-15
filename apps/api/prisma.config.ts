import { defineConfig } from 'prisma/config';

// Load apps/api/.env when present; CI and containers set real env vars instead.
try {
  process.loadEnvFile();
} catch {
  // no .env file
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Migrations need a direct connection; Neon's pooled URL (DATABASE_URL in
    // production) goes through PgBouncer. The Neon integration sets both.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  },
});
