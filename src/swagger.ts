import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * API documentation: Swagger UI at /docs, the OpenAPI JSON at /docs-json.
 *
 * A separate function so the e2e tests can set it up the same way main.ts
 * does. It is public, as most API docs are; in a deployment that should not
 * expose them, skip this call.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Facility Search API')
    .setDescription('Search fitness facilities and read their details.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
