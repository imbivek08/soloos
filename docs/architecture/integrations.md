# Integrations

This document distinguishes **implemented** integrations from **planned** ones. The repository contains only design notes for Notion, GitHub, and AI (`docs/INTEGRATIONS.md`) plus roadmap entries (`docs/ROADMAP.md`).

## Implemented integrations

### Better Auth (authentication provider)

- Package: `better-auth` `1.7.31` via `src/lib/auth.ts`, `src/lib/auth-client.ts`, and `src/lib/auth-server.ts`.
- Configuration: Prisma adapter (`postgresql`), email/password enabled, secret `BETTER_AUTH_SECRET`, base URL `BETTER_AUTH_URL`.
- Endpoint: `src/app/api/auth/[...all]/route.ts` exports `GET` and `POST` from `toNextJsHandler(auth)`.
- Storage: `User`, `Session`, `Account`, `Verification` Prisma models.
- Scope: email/password credentials only; no OAuth providers, 2FA, or email verification delivery configured in code.
- Credentials for the optional demo user are created by `prisma/seed.mjs` (`prisma db seed`) using `better-auth/crypto` password hashing.

### Local weather and city lookup (client-side)

Implemented in `src/components/local-weather-card.tsx`:

| Service | Endpoint | Trigger | Data used |
|---|---|---|---|
| Open-Meteo | `https://api.open-meteo.com/v1/forecast?latitude=...&longitude=...&current=temperature_2m,apparent_temperature,is_day,weather_code&timezone=auto` | User clicks "Enable weather"/"Refresh weather" and grants browser geolocation | Current temperature, apparent temperature, day/night, weather code, timezone |
| BigDataCloud | `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=...&longitude=...&localityLanguage=en` | Same action, best-effort after weather fetch | City/locality name for display |

Characteristics:
- Calls originate directly from the user's browser; no server proxy, API keys, caching, or persistence.
- Geolocation is opt-in per session via browser permission; nothing is stored server-side.
- Weather code mapping covers clear, clouds, fog, drizzle, rain, snow, thunderstorm.
- If reverse geocoding fails, UI falls back to timezone-derived city and shows a status message.
- Unknown/undocumented: third-party API rate limits, terms, and privacy compliance are not addressed in code.

### Database (PostgreSQL via Prisma)

- Connection via `DATABASE_URL` (example in `.env.example`); validated with env startup checks (`src/lib/env.ts`, `src/instrumentation.ts`).
- Migrations in `prisma/migrations` (including `20261226053010_life_areas_and_plan` for project kinds, journal categories, daily plan, and learning items, plus `20261227021422_plan_item_resource_url` for optional plan-block links); `npm run db:deploy` (`prisma migrate deploy`) is run by the deploy workflow before Vercel deployment.
- `prisma/seed.mjs` creates a demo user/workspace via `npm run db:seed` (no external service), including six life-area plan blocks for today (with an article link on the reading block) and four learning items.
- Not a third-party SaaS integration, but external infrastructure required at runtime. Life areas/daily plan/learning pipeline are local PostgreSQL data only with no external sync or integration.

## Planned / documented only (not implemented)

The following are described in existing docs but have **no code, schema models, credentials handling, webhook routes, or packages** in the repository:

- **Notion** (`docs/INTEGRATIONS.md`): OAuth authorization code flow, encrypted token storage, database mapping to Projects/Tasks/Content Ideas/Notes, external ID storage, idempotent webhook processing, conflict rules, one-way then two-way sync. No `IntegrationConnection`, `SyncEvent`, or sync tables exist despite `docs/PRODUCT.md` listing them. No schedule for sync. `content/page.tsx` includes no publish integration.
- **GitHub** (`docs/INTEGRATIONS.md`): OAuth or GitHub App installation, events (push, pull_request, issues, release), normalized activity references, repo selection, AI privacy constraint. `Project.repoUrl` exists as a stored URL only; no GitHub API calls or OAuth.
- **AI content generation** (`docs/INTEGRATIONS.md`, `docs/PRODUCT.md`, `docs/ROADMAP.md`): provider abstraction, user-selected sources, structured drafts with source links, human approval before publishing. No AI SDK dependency, provider config, or endpoints; no generation UI. Current workflow is manual, including the journal→content conversion modal (copy/prefill only, no AI).
- **Publishing/distribution adapters**: explicitly excluded from v0.1 (`README.md`: "Never publish automatically in v0.1"). `ContentStatus` includes `READY_TO_PUBLISH` and `PUBLISHED`, managed manually via UI.
- **Builder CLI** (`solo capture`, `solo today`, `solo log`): roadmap Phase 4; no CLI code or device auth/token model.
- **Calendar/asset storage/analytics**: roadmap Phase 5; no models (`Asset`, `DailyReview` etc.) or code.

## Deployment integrations

- **GitHub Actions CI** (`.github/workflows/ci.yml`): actions versions pinned to `checkout@v7`, `setup-node@v7`, `upload-artifact@v7`; runs `npm ci`, `npm run db:generate`, typecheck, lint, test, build, and uploads `.next/` with hidden files included. Node 22, npm cache, no database service or env vars.
- **GitHub Actions Deploy** (`.github/workflows/deploy.yml`): triggered by CI `workflow_run` completion, gated on CI success for a `push` on `main`, checks out `github.event.workflow_run.head_sha`; runs `npm run db:deploy` using the `DATABASE_URL` repository secret, then uses `amondnet/vercel-action@v20` with secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Serialized by `concurrency: production-deploy`. Vercel runtime env vars and database provisioning are configured outside this repo (exact process undocumented).
- There is no integration with Sentry/observability, email, analytics, or other external services in the codebase.

## Integration conventions for future work

From existing `docs/INTEGRATIONS.md` (design intent to preserve):
- Store provider tokens encrypted at rest.
- Keep external IDs on mapped records and process webhooks idempotently with authenticity verification where supported.
- Prefer user-triggered sync with visible status before background sync; define conflict policy before two-way sync and never silently overwrite edits.
- Use a provider interface for AI; pass only user-selected notes; return drafts with source links; keep approval/publishing separate and never send private code/logs to AI without explicit consent.
