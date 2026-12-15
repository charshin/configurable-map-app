import { API_KEY_HEADER } from '@confmap/shared';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { envSchema } from '../config/env.js';
import { HealthController } from '../health/health.controller.js';
import { ApiKeyGuard } from './api-key.guard.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

const SECRET = 'a'.repeat(32);

@Controller('things')
class ThingsController {
  @Get()
  list() {
    return [];
  }
}

async function appWith(secret: string | undefined): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [ThingsController, HealthController],
    providers: [
      { provide: ConfigService, useValue: new ConfigService({ API_SHARED_SECRET: secret }) },
      { provide: APP_GUARD, useClass: ApiKeyGuard },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  return app.init();
}

describe('ApiKeyGuard', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  it('allows everything when no secret is configured (local development)', async () => {
    app = await appWith(undefined);
    await request(app.getHttpServer()).get('/things').expect(200);
  });

  it('rejects a missing or wrong key with 401 in the API error shape', async () => {
    app = await appWith(SECRET);
    const missing = await request(app.getHttpServer()).get('/things').expect(401);
    expect(missing.body.error.code).toBe('UNAUTHENTICATED');
    await request(app.getHttpServer()).get('/things').set(API_KEY_HEADER, 'wrong').expect(401);
    await request(app.getHttpServer()).get('/things').set(API_KEY_HEADER, 'b'.repeat(32)).expect(401);
  });

  it('accepts the right key', async () => {
    app = await appWith(SECRET);
    await request(app.getHttpServer()).get('/things').set(API_KEY_HEADER, SECRET).expect(200);
  });

  it('keeps /health public', async () => {
    app = await appWith(SECRET);
    await request(app.getHttpServer()).get('/health').expect(200);
  });
});

describe('envSchema', () => {
  const DATABASE_URL = 'postgresql://u:p@localhost:5432/db';

  it('requires API_SHARED_SECRET on Vercel', () => {
    expect(envSchema.safeParse({ DATABASE_URL, VERCEL: '1' }).success).toBe(false);
    expect(envSchema.safeParse({ DATABASE_URL, VERCEL: '1', API_SHARED_SECRET: SECRET }).success).toBe(true);
  });

  it('does not require it locally', () => {
    expect(envSchema.safeParse({ DATABASE_URL }).success).toBe(true);
  });
});
