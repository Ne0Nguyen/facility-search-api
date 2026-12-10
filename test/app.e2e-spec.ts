import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

// Starts the whole app and calls it over HTTP, like a real client would.
const ALLOWED_ORIGIN = 'https://app.example.com';

describe('Facility Search API (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  /** A GET request that carries the token. */
  const get = (path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { corsOrigins: [ALLOWED_ORIGIN] });
    await app.init();

    // Sign in once and reuse the token (the mock login takes 0.5-2 seconds).
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'jane@example.com', password: 'secret' })
      .expect(200);
    token = response.body.token;
  }, 15_000);

  afterAll(() => app.close());

  describe('security headers and CORS', () => {
    it('sends the helmet security headers', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['content-security-policy']).toBeDefined();
      expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('allows a listed origin', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .set('Origin', ALLOWED_ORIGIN)
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBe(
        ALLOWED_ORIGIN,
      );
    });

    it('gives no CORS header to another origin', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .set('Origin', 'https://evil.example.com')
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('authentication', () => {
    it('answers 401 without a token', async () => {
      await request(app.getHttpServer()).get('/facilities?q=City').expect(401);
      await request(app.getHttpServer())
        .get('/facilities/facility-001')
        .expect(401);
    });

    it('answers 401 for a token that is not valid', () =>
      request(app.getHttpServer())
        .get('/facilities')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401));

    it('answers 401 for a login with wrong credentials', () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'jane@example.com', password: 'error' })
        .expect(401));

    it('answers 400 for a login without a valid email', () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'not-an-email', password: 'secret' })
        .expect(400));
  });

  describe('GET /facilities', () => {
    it('finds facilities by part of their name', async () => {
      const response = await get('/facilities?q=City').expect(200);

      expect(response.body).toEqual({
        data: [
          {
            id: 'facility-001',
            name: 'City Fitness Central',
            address: '123 Market St, Sydney, NSW 2000',
          },
        ],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    });

    it('filters by amenities', async () => {
      const pool = await get('/facilities?amenities=Pool&limit=100').expect(
        200,
      );
      const poolOrSauna = await get(
        '/facilities?amenities=Pool,Sauna&limit=100',
      ).expect(200);

      expect(pool.body.meta.total).toBeGreaterThan(0);
      expect(pool.body.meta.total).toBeLessThan(100);
      expect(poolOrSauna.body.meta.total).toBeGreaterThanOrEqual(
        pool.body.meta.total,
      );
    });

    it('paginates', async () => {
      const response = await get('/facilities?limit=5&page=2').expect(200);

      expect(response.body.data).toHaveLength(5);
      expect(response.body.meta).toEqual({
        page: 2,
        limit: 5,
        total: 100,
        totalPages: 20,
      });
    });

    it('uses the default for an empty page or limit', async () => {
      const response = await get('/facilities?page=&limit=').expect(200);

      expect(response.body.meta).toMatchObject({ page: 1, limit: 20 });
    });

    it('answers 400 for an invalid page or limit', async () => {
      await get('/facilities?limit=101').expect(400);
      await get('/facilities?page=0').expect(400);
      await get('/facilities?page=abc').expect(400);
    });
  });

  describe('GET /facilities/:id', () => {
    it('returns the name, address, amenities and coordinates', async () => {
      const response = await get('/facilities/facility-001').expect(200);

      expect(response.body).toEqual({
        id: 'facility-001',
        name: 'City Fitness Central',
        address: '123 Market St, Sydney, NSW 2000',
        location: { latitude: -33.8703, longitude: 151.208 },
        facilities: ['Pool', 'Sauna', '24/7 Access', 'Yoga Classes'],
      });
    });

    it('answers 404 for an unknown id', () =>
      get('/facilities/facility-999').expect(404));
  });

  it('GET /health works without a token', () =>
    request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }));

  it('GET /docs-json documents the routes and their responses', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const paths = response.body.paths;

    expect(Object.keys(paths)).toEqual(
      expect.arrayContaining([
        '/auth/login',
        '/facilities',
        '/facilities/{id}',
        '/health',
      ]),
    );
    expect(Object.keys(paths['/facilities'].get.responses)).toEqual(
      expect.arrayContaining(['200', '400', '401', '429']),
    );
    expect(
      paths['/facilities'].get.responses['200'].content['application/json']
        .schema,
    ).toBeDefined();
    expect(Object.keys(paths['/facilities/{id}'].get.responses)).toEqual(
      expect.arrayContaining(['200', '401', '404', '429']),
    );
  });
});
