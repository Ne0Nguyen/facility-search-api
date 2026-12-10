# Facility Search API

A REST API to search fitness facilities by name, filter them by amenities and read a facility's details. Built with NestJS and TypeScript for the Facility Search coding challenge.

## Run it

Requires Node.js 24. Settings (`PORT`, `THROTTLE_LIMIT`, `CORS_ORIGINS`) can go in a `.env` file: copy `.env.example`. The `start` scripts load it when it exists.

```bash
npm install
npm run start:dev        # http://localhost:3000, restarts on change
```

Interactive documentation is at <http://localhost:3000/docs>.

```bash
# 1. Sign in. The provided mock accepts any email; the password "error" simulates a failure.
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"jane@example.com","password":"secret"}'
# -> { "token": "...", "user": { ... } }

# 2. Search by partial name (replace TOKEN with the token from step 1)
curl -H 'Authorization: Bearer TOKEN' 'http://localhost:3000/facilities?q=City'

# 3. Read one facility
curl -H 'Authorization: Bearer TOKEN' http://localhost:3000/facilities/facility-001
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests of the search logic and the auth guard |
| `npm run test:e2e` | End-to-end tests: starts the app and calls it over HTTP |
| `npm run bench` | Times the search on 100,000 generated facilities |
| `npm run lint`, `npm run format:check` | Lint, and check the formatting |
| `npm run build` then `npm run start:prod` | Compile once and run `dist/main.js` |

With Docker:

```bash
docker build -t facility-search-api .
docker run -p 3000:3000 facility-search-api
```

CI (`.github/workflows/ci.yml`) runs the format check, lint, build, unit and e2e tests, and the Docker build on every push to `main` and every pull request.

## Endpoints

| Method and path | Token needed | Purpose |
| --- | --- | --- |
| `POST /auth/login` | no | Mock sign-in; returns `{ token, user }` |
| `GET /facilities` | yes | Search by name, filter by amenities, paginated |
| `GET /facilities/:id` | yes | All details of one facility |
| `GET /health` | no | Health check |
| `GET /docs` | no | Swagger UI (OpenAPI JSON at `/docs-json`) |

### `GET /facilities`

| Query parameter | Default | Notes |
| --- | --- | --- |
| `q` | none | Part of the name, case-insensitive. Without it, every facility is listed. |
| `amenities` | none | Comma-separated, e.g. `Pool,Sauna`. A facility matches when it has at least one. |
| `page` | `1` | Starts at 1. Empty (`page=`) means the default. |
| `limit` | `20` | 1 to 100. Empty means the default. |

```json
{
  "data": [
    { "id": "facility-001", "name": "City Fitness Central", "address": "123 Market St, Sydney, NSW 2000" }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Results are sorted by name (then by id when names are equal), so paging is stable.

### `GET /facilities/:id`

```json
{
  "id": "facility-001",
  "name": "City Fitness Central",
  "address": "123 Market St, Sydney, NSW 2000",
  "location": { "latitude": -33.8703, "longitude": 151.208 },
  "facilities": ["Pool", "Sauna", "24/7 Access", "Yoga Classes"]
}
```

### Errors

Errors use NestJS's standard body: `{ "statusCode", "message", "error" }`. The rate limiter's 429 is the exception: its body is `{ "statusCode": 429, "message": "Too many requests" }`, with no `error` field.

| Status | When |
| --- | --- |
| 400 | Invalid query parameter or body. `message` says which one. |
| 401 | Missing or invalid token, or wrong credentials on sign-in. |
| 404 | No facility has that id. |
| 429 | Too many requests. The `Retry-After` header gives the seconds to wait. |

## How the code is organised

```
src/
  main.ts                           starts the server
  configure-app.ts                  security headers, CORS, Swagger
  swagger.ts                        sets up Swagger at /docs
  app.module.ts                     root module: wires everything together
  health.controller.ts              GET /health
  auth/
    mock-auth.ts                    the provided mock (login, verifyToken)
    auth.guard.ts                   checks the token before every route
    public.decorator.ts             @Public() marks a route that needs no token
    auth.controller.ts              POST /auth/login
  facility-search/
    facility-search.controller.ts   maps the two URLs to service calls
    facility-search.service.ts      loads the data, searches, finds by id
    search-query.schema.ts          validation rules for the query string
    facility.ts                     TypeScript types
    data/facilities.json            the provided data
test/
  app.e2e-spec.ts                   end-to-end tests
  rate-limit.e2e-spec.ts            end-to-end test of the rate limit
bench/
  search.bench.ts                   search timings on 100,000 facilities
```

A request to `GET /facilities?q=city` goes through these steps:

1. `helmet` adds the security headers (and CORS headers, for an allowed origin).
2. `ThrottlerGuard` checks the rate limit.
3. `AuthGuard` checks the token.
4. The validation pipe checks the query string against `searchQuerySchema`.
5. `FacilitySearchController.search()` calls `FacilitySearchService.search()`.
6. The returned object is sent as JSON.

## Design decisions

### Search performance

The requirement is partial matching that still performs with 100,000+ facilities.

At startup the service prepares the data once: it sorts the facilities by name, stores a lower-cased copy of each name and amenity, and builds a `Map` from id to facility. A search is then one pass over the list with `includes()`, with no sorting and no lower-casing of stored data per request. Reading one facility is a `Map` lookup.

`npm run bench` measures this on 100,000 facilities (copies of the bundled 100). On a laptop:

| Case | Mean time |
| --- | --- |
| `q=harbour` (few matches) | 2.4 ms |
| `q=fit` (many matches) | 2.6 ms |
| no search term (every facility matches) | 1.7 ms |
| `q=city&amenities=Pool,Sauna` | 2.8 ms |
| `GET /facilities/:id` lookup | under 0.001 ms |

This is the simplest approach that meets the stated scale. Its cost grows with the number of facilities, and the data must fit in memory. With millions of rows, or data that changes, I would move it to a database with a text index (for example Postgres with `pg_trgm`) or a search engine. Only `FacilitySearchService` would change.

### Authentication

`AuthGuard` is registered for the whole app, so every route needs a token unless it is marked `@Public()`. A new route is therefore protected by default.

The guard uses the provided `verifyToken()`. It also refuses a token that decodes correctly and contains no user, because `verifyToken()` returns `undefined` for those and does not throw.

Three known weaknesses come from the mock, and a real identity provider would remove all of them:

- The mock token is plain base64 with no signature, so anyone can create one.
- The token's `exp` is never checked, so a token never expires.
- `verifyToken()` waits 100 to 500 ms on every call, so each request takes at least that long. In production I would verify a signed JWT locally, which takes well under a millisecond.

### Validation

The query string and the login body are checked with Zod schemas. An invalid value is answered with 400 and a message naming the field, before the controller method runs.

How it works: `StandardSchemaValidationPipe` is registered once for the whole app (`APP_PIPE` in `app.module.ts`). It validates every parameter that declares a schema, such as `@Query({ schema: searchQuerySchema })`, and replaces the raw value with the parsed one, so `page` arrives as the number `2`, not the string `"2"`. The response schemas in `facility.ts` feed Swagger through `standardSchema` in `@ApiOkResponse`, so the documentation is generated from the same definitions as the types.

The classic NestJS approach does the same with a DTO class: `class SearchQueryDto { @IsOptional() @IsString() q?: string; @Type(() => Number) @IsInt() @Min(1) page = 1; ... }`, the global `ValidationPipe({ transform: true })`, and `@ApiProperty()` on each field for Swagger. I chose Zod because one schema gives the validation, the TypeScript type (`z.infer`) and the documentation, with no decorators to keep in step.

The data file is validated too: at startup `parseFacilities()` checks every facility against `facilitySchema` and refuses an id that appears twice. Bad data stops the app with a message naming the problem, instead of failing on the request that reads it.

### Security headers and CORS

`helmet` adds the usual security headers to every response (`X-Content-Type-Options`, a Content-Security-Policy, `Strict-Transport-Security`) and removes `X-Powered-By`. CORS is off by default; `CORS_ORIGINS` lists the browser origins that may call the API, e.g. `CORS_ORIGINS=https://app.example.com,http://localhost:5173`.

### Stretch goals

Done: amenity filter, pagination, health check, Swagger documentation, rate limiting (100 requests per minute per IP address).

Not done: a caching layer. Search already answers from memory in a few milliseconds, so a cache would add code without a visible gain. It becomes worthwhile once the data is in a database.

## Limitations and next steps

- The rate-limit counters are in the memory of one process. Running several instances needs a shared store such as Redis. Behind a proxy or load balancer, Express's `trust proxy` setting must be configured, or every client is counted as the proxy's address.
- The data is loaded at startup and is read-only. Changing it means a restart.
- Matching is plain "contains". There is no typo tolerance and no search by address or suburb.
- The amenity filter only supports "has any of these". An "all of these" mode would be a small addition.
- Not done: structured (JSON) logging configuration.
