import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { FacilitySearchModule } from './facility-search/facility-search.module.js';
import { HealthController } from './health.controller.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

/** THROTTLE_LIMIT from the environment, 100 when unset. Fails fast on a bad value. */
function throttleLimit(): number {
  const raw = process.env.THROTTLE_LIMIT?.trim();
  if (!raw) return 100;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(
      `THROTTLE_LIMIT must be a positive integer, got "${process.env.THROTTLE_LIMIT}"`,
    );
  }
  return limit;
}

@Module({
  imports: [
    // Tracing, logs and error telemetry. Off until the project is linked:
    // `npx @nestjs/observe link` writes the key pair into .env.
    ObserveModule.forRoot({
      enabled: Boolean(process.env.OBSERVE_APP_KEY),
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'facility-search-api',
    }),
    // Rate limit: each IP address may send THROTTLE_LIMIT (100) requests per minute.
    ThrottlerModule.forRoot({
      errorMessage: 'Too many requests',
      throttlers: [{ ttl: 60_000, limit: throttleLimit() }],
    }),
    FacilitySearchModule,
  ],
  controllers: [AuthController, HealthController],
  providers: [
    // APP_GUARD and APP_PIPE apply to every route in the app.
    // Guards run in this order: rate limit first, then authentication.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    // Validates every parameter that declares a `schema`; failures are 400s.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
