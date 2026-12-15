import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { INestApplication } from '@nestjs/common';
import type { Request, Response } from 'express';

const require = createRequire(import.meta.url);

/**
 * swagger-ui-dist's version names its files' URLs. npm never republishes a
 * version and the lockfile pins its integrity hash, so the version identifies
 * the bytes as well as a content hash would, without hashing 2 MB at cold start.
 */
const { version } = require('swagger-ui-dist/package.json') as {
  version: string;
};

/**
 * Each file named literally: Vercel bundles only the files the code visibly
 * references, so serving swagger-ui-dist's folder by path left them out.
 */
const FILES = {
  'swagger-ui.css': ['text/css; charset=utf-8', require.resolve('swagger-ui-dist/swagger-ui.css')],
  'swagger-ui-bundle.js': [
    'text/javascript; charset=utf-8',
    require.resolve('swagger-ui-dist/swagger-ui-bundle.js'),
  ],
  'swagger-ui-standalone-preset.js': [
    'text/javascript; charset=utf-8',
    require.resolve('swagger-ui-dist/swagger-ui-standalone-preset.js'),
  ],
  'favicon-32x32.png': ['image/png', require.resolve('swagger-ui-dist/favicon-32x32.png')],
  'favicon-16x16.png': ['image/png', require.resolve('swagger-ui-dist/favicon-16x16.png')],
} as const;

/** The URL changes with the content, so browsers and the CDN may keep it forever. */
const IMMUTABLE = 'public, max-age=31536000, s-maxage=31536000, immutable';
/**
 * Changes only with a deploy. Vercel's CDN keys cached function responses by
 * deployment, so it may keep them; browsers revalidate each time.
 */
const PER_DEPLOYMENT = 'public, max-age=0, s-maxage=31536000';

/**
 * Swagger UI at `${docsPath}`, reading the OpenAPI document from `${jsonPath}`.
 * Replaces Nest's built-in UI, whose asset URLs are fixed names that can't be
 * cached for long without serving stale files after an upgrade.
 */
export function serveSwaggerUi(app: INestApplication, docsPath: string, jsonPath: string): void {
  const http = app.getHttpAdapter();
  const assets = `${docsPath}/assets/${version}`;
  const html = page(assets, jsonPath);

  http.get(docsPath, (_req: Request, res: Response) => {
    res.type('html').set('Cache-Control', PER_DEPLOYMENT).send(html);
  });

  for (const [name, [type, file]] of Object.entries(FILES)) {
    let body: Buffer | undefined;
    http.get(`${assets}/${name}`, (_req: Request, res: Response) => {
      body ??= readFileSync(file);
      res.type(type).set('Cache-Control', IMMUTABLE).send(body);
    });
  }

  // Nest serves the document itself; this only sets its caching.
  app.use(jsonPath, (_req: Request, res: Response, next: () => void) => {
    res.set('Cache-Control', PER_DEPLOYMENT);
    next();
  });
}

function page(assets: string, jsonPath: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Configurable Map API</title>
<link rel="stylesheet" href="${assets}/swagger-ui.css">
<link rel="icon" type="image/png" href="${assets}/favicon-32x32.png" sizes="32x32">
<link rel="icon" type="image/png" href="${assets}/favicon-16x16.png" sizes="16x16">
<style>body { margin: 0 } .swagger-ui .topbar .download-url-wrapper { display: none }</style>
</head>
<body>
<div id="swagger-ui"></div>
<script src="${assets}/swagger-ui-bundle.js"></script>
<script src="${assets}/swagger-ui-standalone-preset.js"></script>
<script>
window.ui = SwaggerUIBundle({
  url: '${jsonPath}',
  dom_id: '#swagger-ui',
  deepLinking: true,
  // Keeps the key entered under Authorize across reloads (in localStorage).
  persistAuthorization: true,
  presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
  plugins: [SwaggerUIBundle.plugins.DownloadUrl],
  layout: 'StandaloneLayout',
});
</script>
</body>
</html>
`;
}
