import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp, parseCorsOrigins } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  configureApp(app, {
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  });

  // On SIGTERM or SIGINT, stop accepting connections and run the modules'
  // shutdown hooks before the process exits.
  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
