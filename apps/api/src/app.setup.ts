import { API_KEY_HEADER } from '@confmap/shared';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_KEY_SCHEME } from './common/api-key.guard.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { createValidationPipe } from './common/validation.js';
import { serveSwaggerUi } from './swagger-ui.js';

export const API_PREFIX = 'api';

/** Prefix, validation and error format. Shared by main.ts and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  return app;
}

/** OpenAPI document at /api/docs (UI) and /api/docs-json (JSON). */
export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Configurable Map API')
    .setDescription(
      'Saved display configurations for map datasets: symbology (point colour and size) and attribute table columns. ' +
        'Errors always use the ApiError shape. The X-User-Id header identifies the caller; it is a stand-in for real authentication.\n\n' +
        '**Try it out:** the deployed API answers only the web app, which sends a shared secret in X-Api-Key, ' +
        'so requests from this page get 401 there. Run the API locally (see the README), where no key is needed.',
    )
    .setVersion('1.0')
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: API_KEY_HEADER,
        description: 'The shared secret the web app sends. Required when the API sets API_SHARED_SECRET (on Vercel).',
      },
      API_KEY_SCHEME,
    )
    .addSecurityRequirements(API_KEY_SCHEME)
    .build();
  const document = SwaggerModule.createDocument(app, config);
  // Before SwaggerModule.setup: it registers the JSON route, which ends the
  // response, so the caching middleware has to come first.
  serveSwaggerUi(app, `/${API_PREFIX}/docs`, `/${API_PREFIX}/docs-json`);
  SwaggerModule.setup(`${API_PREFIX}/docs`, app, document, { ui: false });
}
