import { timingSafeEqual } from 'node:crypto';
import { API_KEY_HEADER } from '@confmap/shared';
import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ApiSecurity } from '@nestjs/swagger';
import type { Request } from 'express';
import type { Env } from '../config/env.js';
import { ApiException } from './api.exception.js';

const IS_PUBLIC = 'confmap:isPublic';

/** The OpenAPI security scheme for X-Api-Key, required by every operation unless @Public(). */
export const API_KEY_SCHEME = 'api-key';

/**
 * Marks a route as callable without the shared secret (for example, health checks).
 * `ApiSecurity({})` documents that: an empty requirement means no key is needed.
 */
export const Public = () => applyDecorators(SetMetadata(IS_PUBLIC, true), ApiSecurity({}));

/**
 * Lets only the web app (BFF) call the API. The BFF sends the shared secret in
 * X-Api-Key, so a stranger who finds the API's public URL can't call it, or
 * pose as any user through X-User-Id.
 *
 * Off when API_SHARED_SECRET is unset (local development and tests, where the
 * API is on localhost). The env schema requires it on Vercel.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly secret: Buffer | undefined;

  constructor(
    config: ConfigService<Env, true>,
    private readonly reflector: Reflector,
  ) {
    const secret = config.get('API_SHARED_SECRET', { infer: true });
    this.secret = secret === undefined ? undefined : Buffer.from(secret);
  }

  canActivate(ctx: ExecutionContext): boolean {
    if (this.secret === undefined) return true;
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) {
      return true;
    }
    const sent = Buffer.from(ctx.switchToHttp().getRequest<Request>().header(API_KEY_HEADER) ?? '');
    // Equal lengths first: timingSafeEqual throws otherwise.
    if (sent.length === this.secret.length && timingSafeEqual(sent, this.secret)) return true;
    throw ApiException.unauthenticated('Missing or invalid X-Api-Key header. Only the web app can call this API.');
  }
}
