import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { setupSwagger } from './swagger.js';

export interface AppOptions {
  /** Browser origins allowed to call the API. Empty: no cross-origin calls. */
  corsOrigins: string[];
}

/**
 * The HTTP setup that sits outside the modules: security headers, CORS and
 * the Swagger docs. A separate function so the e2e tests set up the app the
 * same way main.ts does.
 */
export function configureApp(
  app: INestApplication,
  { corsOrigins }: AppOptions,
): void {
  // Security headers on every response: X-Content-Type-Options: nosniff,
  // a Content-Security-Policy, Strict-Transport-Security, and no X-Powered-By.
  // The CSP's upgrade-insecure-requests is turned off: over plain http (a
  // container reached by its IP address) it makes the browser fetch the
  // Swagger UI scripts over https, and the docs page stays blank. TLS is the
  // proxy's job, and Strict-Transport-Security still applies once it is on.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );

  // Without CORS headers a browser page on another origin cannot read the
  // responses. Only the listed origins get them; `enableCors()` with no
  // options would allow every origin.
  if (corsOrigins.length > 0) {
    app.enableCors({ origin: corsOrigins });
  }

  setupSwagger(app);
}

/** CORS_ORIGINS is comma-separated, e.g. "https://app.example.com,http://localhost:5173". */
export function parseCorsOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
}
