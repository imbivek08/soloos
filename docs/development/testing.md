# Testing

## Framework configuration

- Runner: **Vitest 5** (`vitest.config.mts`).
- Environment: `node` (no jsdom/happy-dom, no React component rendering setup).
- Globals enabled: `describe`, `it`, `expect`, `vi`, `beforeEach` are available; tests still import them explicitly.
- Path aliases resolved via `resolve.tsconfigPaths: true` (maps `@/*` to `src/*`).
- Test discovery follows Vitest defaults (`**/*.{test,spec}.?(c|m)[jt]s?(x)`), with all current tests colocated next to source as `*.test.ts`.
- No setup file, coverage thresholds, snapshot tests, or DB fixtures exist.
- No external services or database are required; Prisma, auth, and Next.js modules are mocked.

## Commands

```bash
npm run test        # vitest run (single run, non-watch)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint ... --max-warnings=0
npm run build       # next build
```

There is no `test:watch` or coverage script. For watch mode run `npx vitest`.

## Current test coverage

At documentation time: **26 test files, 225 tests, all passing** via `npm run test`.

| File | Tests | Focus |
|---|---|---|
| `src/lib/capture.test.ts` | 7 | `captureSchema`: supported kinds, empty/whitespace rejection, max length boundary (5000 accepted, 5001 rejected), optional trimmed `projectId` (empty rejected). |
| `src/lib/drafts.test.ts` | 5 | `parseDraft` (malformed JSON, known-string-field filtering, empty funnel) and `hasDraftContent` (defaults vs changed values/selects). |
| `src/lib/focus-timer.test.ts` | 16 | `focus-timer`: target normalization, elapsed/remaining/progress, pause/resume accumulation, target finish/cap, clock-backward re-anchor, missing `startedAt`, stop/reset, duration rounding/formatting, badge copy, defensive deserialize/restore. |
| `src/lib/plan.test.ts` | 8 | Local date keys (`localDateKey`, strict `isValidDateKey` incl. leap/invalid dates, `shiftDateKey` month/year/fallback, local date conversion/formatting), `needsProjectBlock` guardrail, and `ProjectKind`/`JournalCategory`/`PlanArea` type guards plus `isProjectPlanArea` (project selector applies only to Personal/Freelance). |
| `src/lib/review.test.ts` | 7 | `getWeekStart` (mid-week, Sunday, Monday, month/year boundaries, immutability) and `formatWeekRange` (same-year and cross-year ranges). |
| `src/lib/transitions.test.ts` | 14 | `resolveCompletedAt`/`resolvePublishedAt`/`resolvePlanCompletedAt`/`resolveLearningCompletedAt`: omitted status untouched, stamp entering final status, fill missing timestamp, preserve existing, clear on leaving, no-op clear for never-final records. |
| `src/lib/url.test.ts` | 3 | `isHttpUrl`/`safeHttpUrl`: accepts http/https, rejects other schemes/malformed values; `urlHostLabel` extracts safe display hosts. |
| `src/lib/auth.test.ts` | 2 | `requireSession()`: mocks `@/lib/auth` (`auth.api.getSession`) and `next/headers`; verifies session passthrough and null case. |
| `src/lib/env.test.ts` | 8 | `parseEnv`/`getEnv`: valid env, `postgres://` and `postgresql://` URLs, trimming, missing/invalid variables, short secret, invalid URL, aggregated error message. |
| `src/lib/api.test.ts` | 9 | `jsonError` (with/without details), `withRouteErrorHandling` (response passthrough + args forwarding, logs and returns 500 on unexpected errors), `parsePagination` (defaults, valid values, cap, decimal flooring, invalid fallback, custom bounds). |
| `src/lib/auth-config.test.ts` | 1 | Verifies Better Auth is configured with the Prisma adapter, email/password enabled, and env secret/base URL values. |
| `src/instrumentation.test.ts` | 4 | `register()`: validates env on Node runtime, skips edge runtime, skips `phase-production-build`, logs error and calls `process.exit(1)` on invalid env. |
| `src/app/api/auth/[...all]/route.test.ts` | 1 | Verifies the Better Auth `GET`/`POST` handlers are mounted via `toNextJsHandler`. |
| `src/app/api/capture/route.test.ts` | 14 | `POST /api/capture`: 401/400/404/409/500; content idea, workspace content ideas ignored projectId, task with existing/explicit project, optional project ownership checks, WORK_NOTE (`BUILD` category)/LEARNING (`LEARNING` category) sessions with/without chosen project. |
| `src/app/api/projects/route.test.ts` | 9 | `GET`/`POST /api/projects`: 401, list owned projects with counts and pagination, list 500 wrapper, validation 400, create with trimming, empty repo URL normalized to null, `kind`/`clientName` creation, invalid kind/blank client rejection. |
| `src/app/api/projects/[projectId]/route.test.ts` | 8 | `PATCH`/`DELETE /api/projects/[projectId]`: 401, 400 invalid update, 404 unowned/missing, update (incl. archive status, `kind`/`clientName` update and `clientName: null` clear), delete. |
| `src/app/api/tasks/route.test.ts` | 8 | `GET`/`POST /api/tasks`: 401, status filter + pagination, unknown status ignored, validation 400, linked project ownership 404, create with trimmed fields/priority, `completedAt` stamped when created `DONE`. |
| `src/app/api/tasks/[taskId]/route.test.ts` | 12 | `PATCH`/`DELETE /api/tasks/[taskId]`: 401, 400, 404 unowned/missing, project ownership when moving tasks, no lookup when unchanged, update, delete, preserve/clear/untouched `completedAt` transitions. |
| `src/app/api/sessions/route.test.ts` | 8 | `GET`/`POST /api/sessions`: 401, ordered list with pagination, validation 400 (incl. invalid category), project ownership 404, create with project, personal (no lookup), and learning-category session. |
| `src/app/api/sessions/[sessionId]/route.test.ts` | 11 | `PATCH`/`DELETE /api/sessions/[sessionId]`: 401, 400 (incl. invalid category), 404 unowned/missing, project ownership when linking, clears project without lookup, update, category update, delete. |
| `src/app/api/plan/route.test.ts` | 12 | `GET`/`POST /api/plan`: 401, invalid date/before/status/conflicting filters 400, day list with linked project `{id,name,kind}` + pagination, before+status filters, list 500, create validation 400 (incl. invalid/non-http resource URLs), unowned project 404, unlinked and linked creation, reading block with resource link, create 500. |
| `src/app/api/plan/[planItemId]/route.test.ts` | 14 | `PATCH`/`DELETE /api/plan/[planItemId]`: 401, 400 invalid updates (incl. invalid/non-http resource URLs), 404 missing/unowned item, 404 unowned linked project, full update + clearing project (`null`), resource link update + clear (`null`), `completedAt` stamp/preserve/clear transitions, delete, 500s. |
| `src/app/api/learning/route.test.ts` | 9 | `GET`/`POST /api/learning`: 401, ordered list (status asc/updatedAt desc) + pagination, list 500, create validation 400 (status, URL http/https, lengths), minimal creation, full creation, `completedAt` stamped for created `COMPLETED`, create 500. |
| `src/app/api/learning/[learningId]/route.test.ts` | 12 | `PATCH`/`DELETE /api/learning/[learningId]`: 401, 400 invalid updates/URLs, 404 missing/unowned, nullable field clears, `completedAt` stamp/preserve/clear transitions, delete, 500s. |
| `src/app/api/content/route.test.ts` | 10 | `GET`/`POST /api/content`: 401, list with linked session summaries + pagination, validation 400, work-session ownership 404, create linked/unlinked, `publishedAt`/`publishedUrl` on create, malformed URL 400, non-http URL 400. |
| `src/app/api/content/[contentId]/route.test.ts` | 13 | `PATCH`/`DELETE /api/content/[contentId]`: 401, 400, 404 unowned/missing, work-session ownership when linking, clearing link without lookup, full-field update, publish/unpublish timestamp + URL handling, malformed URL 400, delete. |

## Testing patterns used

- **Hoisted mock objects** via `vi.hoisted(...)` then `vi.mock(...)` for modules (`@/lib/auth`, `@/lib/auth-server`, `@/lib/prisma`, `@/lib/env`, `next/headers`, `next/navigation`).
- **`vi.clearAllMocks()` in `beforeEach`** and default resolved mock values per suite.
- **Route handler invocation directly** (`POST(new Request(...))`) with a JSON body; dynamic route context params are passed as `{ params: Promise.resolve({ ... }) }` matching Next.js 15.
- Ownership flows assert both the mocked Prisma `findFirst` call and that no mutation occurs on `404`; linked-record tests verify ownership lookups happen only when IDs change or are supplied. Timestamp tests assert exact `completedAt`/`publishedAt` values, cleared values, and untouched preservation.
- Capture tests cover optional `projectId` ownership and project attachment for tasks/sessions while content ideas ignore it; `LEARNING` captures assert `category: "LEARNING"` and other session captures default `"BUILD"`.
- Plan tests cover strict local date-key validation, `date`+`before` conflict, optional project ownership, optional area reference-link validation/clearing, and completion transitions; learning tests cover nullable field clears, http/https resource URL validation, and completion transitions.
- No real database, network, or Next.js server is started in tests.

## Coverage gaps (known)

- No component/page tests (`Dashboard`, `AppShell`, `Modal`, `FocusTimerDialog`, `ConfirmDialog`, `Toast`, `LocalWeatherCard`, `ProfileMenu`, client pages incl. `/plan`), no hook tests, no DOM/localStorage interaction tests, and no UI interaction tests.
- The auth route test only confirms handlers are mounted; Better Auth sign-up/sign-in flows and session cookie behavior are not tested.
- Error-wrapper 500 behavior is tested on a subset of routes (e.g. project list, API helper itself) rather than every handler; route tests exercise validation/authorization/success paths for all resources.
- No integration/E2E/browser-automation tests, no automated migration/seed tests against PostgreSQL, and no workflow execution tests. All five migrations, seed, and live pages/APIs (incl. `/plan`, plan resource links, and learning/plan CRUD) were verified manually against local PostgreSQL with curl.
- No coverage reporting or thresholds configured.

## CI test behavior

`.github/workflows/ci.yml` runs `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` on Node 22 without provisioning PostgreSQL or setting env vars. Tests are designed to run without external services because Prisma/auth/env validation are mocked. `next build` without env vars still logs Better Auth warnings but completes.

All migrations, the updated seed, and the main pages/APIs were exercised manually against local PostgreSQL (`soloos-postgres`) and the dev server; details and commands are in `setup.md` and `AGENTS.md`.
