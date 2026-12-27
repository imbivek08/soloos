# Development Setup

## Prerequisites

- **Node.js**: README specifies Node.js 20+; CI uses Node.js 22 (`actions/setup-node` v7, npm cache). Use Node 22 if you want to match CI exactly.
- **PostgreSQL**: README specifies PostgreSQL 16+.
- **npm**: lockfile is `package-lock.json`; use `npm ci` for clean installs.

## Environment variables

Copy `.env.example` to `.env` and configure:

| Variable | Purpose | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string used by Prisma; must start with `postgres://` or `postgresql://` | `postgresql://soloos:soloos@localhost:5432/soloos?schema=public` |
| `BETTER_AUTH_SECRET` | Better Auth signing secret; at least 32 characters and must be replaced with a long random value | `replace-with-a-long-random-secret` |
| `BETTER_AUTH_URL` | Base URL of the app; must be a valid URL and should match local dev/prod URL | `http://localhost:3000` |
| `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` / `SEED_USER_NAME` | Optional demo-user overrides read only by `prisma/seed.mjs` | `demo@soloos.dev` / `soloos-demo-password` / `Demo Builder` |

These variables are read in `prisma/schema.prisma` (`DATABASE_URL`), `src/lib/auth.ts` (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`), `src/lib/env.ts`, and `prisma/seed.mjs` (seed overrides). `.env` and `.env.*` are gitignored except `.env.example`.

At server startup, `src/instrumentation.ts` calls `getEnv()` from `src/lib/env.ts` on the Node.js runtime: it validates all three required variables at once and logs an aggregated error before exiting with code `1` if any are missing or invalid. Validation is skipped during the production build phase (`NEXT_PHASE === "phase-production-build"`) and outside the Node.js runtime (edge), so `next build` still succeeds without env vars. Configure env vars before starting a production server or deploying.

**Build-time warning:** with env vars unset, `next build` still completes but logs Better Auth warnings (`Base URL is not set`, default-secret warning) because Better Auth initializes while Next.js collects page data. These are expected without env vars; set real values for deployments.

## Local setup (from README)

1. Install Node.js 20+ and PostgreSQL 16+.
2. Copy `.env.example` to `.env`, set `DATABASE_URL`, set `BETTER_AUTH_URL`, and replace `BETTER_AUTH_SECRET` with a random value of at least 32 characters.
3. Install dependencies: `npm install` (or `npm ci` for reproducibility).
4. Generate the Prisma client: `npm run db:generate` (`prisma generate`).
5. Create/apply migrations: `npm run db:migrate` (`prisma migrate dev`). Existing migrations are `20261222000000_init`, `20261226000000_focus_and_flow` (task completion/content publish timestamps + `publishedUrl`), `20261226000001_backfill_content_timestamps` (backfills legacy done/published rows from `updatedAt`), `20261226053010_life_areas_and_plan` (project `kind`/`clientName`, journal `category`, `DailyPlanItem`, `LearningItem`), and `20261227021422_plan_item_resource_url` (optional plan-block `resourceUrl` for article/reference links).
6. Optional demo data: `npm run db:seed` (`prisma db seed` → `node prisma/seed.mjs`). Requires a reachable database with migrations applied. It creates the demo user `demo@soloos.dev` / `soloos-demo-password` (override via `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, `SEED_USER_NAME`) with two projects (one personal, one freelance with client), five tasks (one completed/timestamped), one work session, three content ideas (one published with URL/timestamp), six plan blocks for today covering all six life areas (the reading block includes a link), and four learning items (one completed). The script is idempotent per user: it skips sample records if a project named `SoloOS` already exists for that user, so an existing demo workspace will not gain the new sample rows.
7. Start the dev server: `npm run dev` and open `http://localhost:3000`. Alternatively create accounts through `/sign-up`.

Prisma 6 prints a deprecation warning for the `package.json#prisma` seed configuration during commands like `prisma validate`; the seed still works, but Prisma 7 will require a `prisma.config.ts`.

## Available scripts

| Command | Action |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production Next.js build |
| `npm run start` | Start production server (after build) |
| `npm run lint` | `eslint . --ext .js,.jsx,.ts,.tsx --max-warnings=0` |
| `npm run test` | `vitest run` (single run, no watch) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | `prisma generate` |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` (apply pending migrations) |
| `npm run db:seed` | `prisma db seed` (runs `node prisma/seed.mjs`) |

There is no `format`, `test:watch`, or `test:coverage` script. Use `npx vitest` for watch mode.

## Running database migrations

- Create a migration during development after editing `prisma/schema.prisma`: `npm run db:migrate` (runs interactive `prisma migrate dev`).
- The schema has five migrations: `20261222000000_init/migration.sql`, `20261226000000_focus_and_flow/migration.sql`, `20261226000001_backfill_content_timestamps/migration.sql`, `20261226053010_life_areas_and_plan/migration.sql`, and `20261227021422_plan_item_resource_url/migration.sql`.
- `prisma/migrations/migration_lock.toml` pins provider to PostgreSQL.
- Apply pending migrations to deployed databases with `npm run db:deploy`; the deploy workflow runs it before deploying to Vercel. To verify locally: `npx prisma migrate status`.
- Do not edit applied migration SQL or `prisma/schema.prisma` without creating a migration.

## CI and deployment

### CI (`.github/workflows/ci.yml`)

Runs on every push to `main` and pull request targeting `main`:
1. `actions/checkout@v7`
2. `actions/setup-node@v7` with Node 22 and npm cache
3. `npm ci`
4. `npm run db:generate`
5. `npm run typecheck`
6. `npm run lint`
7. `npm run test`
8. `npm run build`
9. Uploads `.next/` artifact (`include-hidden-files: true`)

No database service or environment variables are configured in CI; tests mock Prisma/auth and `next build` runs without env vars. As noted above, Better Auth still logs default-secret/base-URL warnings during the build.

### Deploy (`.github/workflows/deploy.yml`)

Triggered by the CI workflow's `completed` event (`workflow_run`) and gated on:
- CI conclusion `success`,
- CI run event `push`,
- CI run branch `main`.

It checks out the CI run's `head_sha`, installs dependencies, generates the Prisma client, runs `npm run db:deploy` with the `DATABASE_URL` repository secret (the database user needs migration privileges), then deploys with `amondnet/vercel-action@v20`. Repository secrets required:
- `DATABASE_URL`
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

A `concurrency: production-deploy` group serializes deploys without cancelling in-progress ones. Application runtime env vars on Vercel (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`) are not defined by this workflow and must be configured in the Vercel project (or upstream provisioning). Actual Vercel project/environment configuration is outside this repository and unknown.

## Verification status

Verified locally on Node 24 / npm 11 with local PostgreSQL 16 (Docker `soloos-postgres`): `npm run typecheck`, `npm run lint`, `npm run test` (**26 files, 225 tests**), and `npm run build` all pass. `node --check prisma/seed.mjs` and `npx prisma validate` also pass. All five migrations and `npm run db:seed` were verified both against the local dev database and a freshly created temporary database, including an idempotent re-seed; live pages/endpoints (dashboard, `/plan`, `/review`, `/projects`, `/journal`, focus timer APIs, project-aware capture, project kind/client, journal category, daily plan + learning CRUD incl. plan resource links, guardrail, timestamp transitions, published/resource URL validation) were smoke-tested with curl against the dev server. Manually verified that `next start` without required env vars exits with code `1` and the aggregated configuration error, and that with valid env vars it reaches `Ready` and serves requests against PostgreSQL.

Not verified here: the updated CI/deploy workflows were reviewed but not executed on GitHub, and no component/E2E/browser-automation suite exists (UI draft/search/focus-timer behavior was validated via helper tests and API smoke tests, not a DOM test runner). `next build` without env vars logs the Better Auth warnings described above.
