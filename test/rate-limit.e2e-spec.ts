import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

// Its own app, so its rate-limit counters start empty and the other e2e
// tests do not share them.
describe('Rate limiting (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('answers 429 with Retry-After after 100 requests in a minute', async () => {
    // /health skips the rate limit, so use a public route that counts. An
    // invalid body is rejected with 400 without waiting for the mock login.
    const login = () =>
      request(app.getHttpServer()).post('/auth/login').send({ email: 'x' });
    for (let i = 0; i < 100; i++) {
      await login().expect(400);
    }

    const response = await login().expect(429);

    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.body).toEqual({
      statusCode: 429,
      message: 'Too many requests',
    });
  });
});
