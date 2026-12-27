# Architecture Overview

## Application purpose

SoloOS is a web workspace for solo builders and technical creators. It connects day-to-day building work (projects, tasks, work sessions) to a content pipeline (ideas through publishing) and a personal operating layer across six life areas. The product thesis and intended workflows are documented in `docs/PRODUCT.md`; the current codebase implements the Phase 0 foundation plus the "Daily Driver" milestone (complete editing flows, journal→content conversion, accurate dashboard counts/summary, onboarding/search/filter polish, and foundation hardening), the "Focus & Flow" milestone (device-local focus timer → prefilled work session → optional linked idea, project-aware quick capture, journal search/filter + local draft autosave, and a weekly `/review` page backed by `Task.completedAt` / `ContentIdea.publishedAt` + optional `publishedUrl`), and the "Life Areas & Daily Plan" milestone (personal/freelance project kinds + client names, journal categories, date-keyed daily plan blocks, learning pipeline, and a study-without-project guardrail integrated into `/plan`, dashboard, and weekly review), as described in `docs/planning/next-features.md`.

## Current technology stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js `15.5.31` (App Router) | React `19.3.1` |
| Language | TypeScript `5.9.3` | `strict: true`, path alias `@/*` → `src/*` |
| Styling | Tailwind CSS `4.3.5` via `@tailwindcss/postcss` | Imported with `@import "tailwindcss"` in `src/app/globals.css` |
| Icons | `lucide-react` | Used across shell, dashboard, dialogs, and forms |
| Database | PostgreSQL | Accessed only through Prisma |
| ORM | Prisma `6.19.3` | Schema at `prisma/schema.prisma`, migrations at `prisma/migrations/20261222000000_init`, `20261226000000_focus_and_flow`, `20261226000001_backfill_content_timestamps`, `20261226053010_life_areas_and_plan`, and `20261227021422_plan_item_resource_url`, seed at `prisma/seed.mjs` |
| Authentication | Better Auth `1.7.31` | Email + password, Prisma adapter |
| Validation | Zod `3.25.76` | Shared capture schema, env schema, route-local schemas |
| Testing | Vitest `5.1.2` | Node environment, tests colocated with source |
| Package manager | npm | `package-lock.json` committed |
| CI/CD | GitHub Actions | CI workflow + CI-gated Vercel deploy workflow with migrations |

No Docker, infrastructure-as-code, container config, or reverse-proxy configuration exists in the repository.

## Runtime components

### 1. Next.js App Router UI (`src/app`, `src/components`)

- **`/` (Dashboard)** — Server Component. Calls `requireSession()`, redirects unauthenticated users to `/sign-in`, then runs parallel Prisma preview queries and accurate `count()` queries (total projects, open/in-progress tasks, work sessions, content ideas, plus today's sessions/`completedAt` tasks/new ideas relative to server local midnight, today's plan items via `localDateKey()`, open learning items/count). Marked `dynamic = "force-dynamic"`. Wraps the server-rendered `Dashboard` in the shared client `AppShell` and passes user name/email for the profile menu. Dashboard includes today's plan panel (with safe link host chips), open-learning preview/pills, `needsProjectBlock` guardrail alert, and project kind/client badges.
- **`/review` (Weekly review)** — Server Component marked `dynamic = "force-dynamic"`. Calls `requireSession()` (redirects to `/sign-in` if absent), computes Monday 00:00 server-local week start with `getWeekStart`, then queries tasks with `completedAt >= weekStart`, content ideas with `publishedAt >= weekStart`, work sessions with `startedAt >= weekStart`, plan items in local date keys `localDateKey(weekStart)..localDateKey(now)`, learning items completed with `completedAt >= weekStart`, plus counts of open tasks, unpublished ideas, open learning items, and today's open plan blocks. Renders metric cards (incl. plan blocks done), open-loop links, completed-task/published-content/learning/plan panels, life-area plan progress + journal category counts, work-session summaries/category badges/total focus minutes, and empty states inside `AppShell`.
- **`/plan` (Daily plan & learning)** — Client Component inside `AppShell`. Navigates days with local date keys, shows all six life areas together, full plan-block CRUD/toggle with an optional owned project selector only for Personal/Freelance and an area-aware reference link (`resourceUrl`, e.g. **Article or book link** for reading, **Resource link** for learning) in its place for Learning/Content/Reading/Writing, safe clickable link chips, learning-pipeline CRUD/status updates, `needsProjectBlock` guardrail banner, plan/learning stats, and project pulse. Fetches `/api/plan?date=` per selected day and first 100 learning/project/session records.
- **`/projects`, `/tasks`, `/journal`, `/content`** — Client Components rendered inside the shared `AppShell`. Fetch data from the corresponding REST API routes, redirect to `/sign-in` on HTTP 401, and refresh after writes or global quick captures. Each supports create, full edit via shared modal, delete via shared confirmation dialog, and inline search/filter controls. Projects add `kind`/`clientName` forms, kind filter, badges, and client-name search; journal adds category select/filter/badge + project filter + draft autosave/restore/discard and journal→linked content conversion; content adds `publishedUrl` editing/display plus create/edit draft autosave. Task status changes stamp/clear `completedAt`; plan block changes stamp/clear `DailyPlanItem.completedAt`; learning status changes stamp/clear `LearningItem.completedAt`; content publish changes stamp/clear `publishedAt`.
- **`/sign-in`, `/sign-up`** — Client Components using the Better Auth React client (`src/lib/auth-client.ts`) and shared split-panel `AuthLayout`.
- **`not-found.tsx`** — Static 404 page.
- **Shared shell (`src/components/app-shell.tsx`)** — Client wrapper for all authenticated pages: desktop sidebar (scrollable), mobile header + 7-item bottom nav including `/plan` and `/review`, profile menu, focus-timer triggers in sidebar/mobile header, global project-aware quick-capture modal (sidebar/mobile/FAB/`C` shortcut), and success toast. Quick capture loads owned projects, defaults to the last-used/owned project (`soloos:last-project-id`), remembers choices, hides the picker for content ideas, and gives project-specific landing feedback. It takes an optional `onCaptured` callback so client pages reload their data; server pages rely on `router.refresh()`.
- **Focus timer (`src/components/focus-timer.tsx`)** — `useFocusTimer` hook persists timer state in localStorage (`soloos:focus-timer:v1`), ticks every second while running, reconciles on visibility/focus/pageshow, and caps elapsed time at the target. `FocusTimerTrigger` shows status badges; `FocusTimerDialog` uses shared `Modal` with `focusKey` across timer → prefilled session form → logged → optional linked idea views, posting to `/api/sessions` and `/api/content`.
- **Shared UI primitives** — `Modal` (focus trap, `[data-autofocus]`, optional `focusKey` refocus for internal view swaps, Escape/overlay close, focus restore, `aria-describedby`), `ConfirmDialog` (replaces browser `confirm()`), `Toast`/`useToast` (success feedback), plus `AuthLayout`, `ProfileMenu`, and `LocalWeatherCard`.

### 2. HTTP API (`src/app/api`)

All resource routes follow Next.js Route Handler conventions and are implemented under `src/app/api`:

| Route | Methods | Purpose |
|---|---|---|
| `/api/auth/[...all]` | GET, POST | Better Auth handler via `toNextJsHandler(auth)` |
| `/api/capture` | POST | Quick capture into `ContentIdea`, `Task`, or `WorkSession` with optional owned `projectId`; `LEARNING` sessions use category `LEARNING`, others default `BUILD` |
| `/api/projects` | GET, POST | List (counts, `?limit`/`?offset`) and create projects (`kind`, optional `clientName`) |
| `/api/projects/[projectId]` | PATCH, DELETE | Update (incl. archive/reactivate, `kind`, nullable `clientName`) or delete an owned project |
| `/api/tasks` | GET, POST | List (optional `?status=`, pagination) and create tasks (stamps `completedAt` if created `DONE`) |
| `/api/tasks/[taskId]` | PATCH, DELETE | Update/delete owned task; status transitions set/clear `completedAt` |
| `/api/sessions` | GET, POST | List (with project, pagination) and create work sessions (`category`) |
| `/api/sessions/[sessionId]` | PATCH, DELETE | Update or delete an owned work session (`category`) |
| `/api/plan` | GET, POST | List plan blocks (`date`, `before`, `status` filters validated; pagination; includes project `{id,name,kind}` and optional `resourceUrl`) and create plan blocks (`title`, `area`, `date`, optional owned `projectId`, optional http/https `resourceUrl`) |
| `/api/plan/[planItemId]` | PATCH, DELETE | Update/delete an owned plan block; validates optional project ownership and nullable `resourceUrl`; `TODO`/`DONE` transitions stamp/clear `completedAt` |
| `/api/learning` | GET, POST | List learning items (status asc/updatedAt desc, pagination) and create learning items (stamps `completedAt` if created `COMPLETED`; validates http/https `resourceUrl`) |
| `/api/learning/[learningId]` | PATCH, DELETE | Update/delete an owned learning item; status transitions set/clear `completedAt`; nullable fields can be cleared; validates `resourceUrl` |
| `/api/content` | GET, POST | List (with linked session, pagination) and create content ideas (stamps `publishedAt` when `PUBLISHED`; validates `publishedUrl`) |
| `/api/content/[contentId]` | PATCH, DELETE | Update/delete owned content idea; status transitions set/clear `publishedAt`, nullable http/https `publishedUrl` |

There are no GET-by-id endpoints for projects, tasks, sessions, or content; list endpoints return collections for the signed-in user. There are no UI pagination controls yet; list clients load the default first 100 records and search/filter client-side.

### 3. Domain and foundation (`src/lib`, `src/instrumentation.ts`)

- `src/lib/prisma.ts` — PrismaClient singleton cached on `globalThis` outside production.
- `src/lib/capture.ts` — Zod schema for quick-capture payloads (`text` trimmed 1–5000 chars, `kind` enum `WORK_NOTE | CONTENT_IDEA | TASK | LEARNING`, optional trimmed non-empty `projectId`).
- `src/lib/areas.ts` — Shared enum constants, typed metadata/hints, and type guards for `ProjectKind` (`PERSONAL | FREELANCE`), `JournalCategory` (`BUILD | LEARNING | READING | WRITING | CONTENT`), `PlanArea` (`PERSONAL | FREELANCE | LEARNING | CONTENT | READING | WRITING` with area-specific link labels/placeholders such as **Article or book link** for reading), and `LearningStatus` (`PLANNED | LEARNING | PRACTICING | COMPLETED`).
- `src/lib/plan.ts` — Local date-key helpers (`localDateKey`, strict `isValidDateKey` rejecting impossible dates, `shiftDateKey`, `dateKeyToLocalDate`, `formatDateKey`) and `needsProjectBlock(areas)` guardrail (true when `LEARNING` appears without `PERSONAL`/`FREELANCE`).
- `src/lib/api.ts` — Shared API helpers: `jsonError`, `withRouteErrorHandling` (logs unexpected errors and returns `500 { error: "Internal server error" }`), `parsePagination` (limit default 100, max 200; offset default 0; invalid values fall back).
- `src/lib/transitions.ts` — Generic completion-timestamp rule backing `resolveCompletedAt` (Task `DONE`), `resolvePublishedAt` (ContentIdea `PUBLISHED`), `resolvePlanCompletedAt` (DailyPlanItem `DONE`), and `resolveLearningCompletedAt` (LearningItem `COMPLETED`): stamp on entering final status, preserve existing stamp, clear on leaving, untouched when status omitted.
- `src/lib/url.ts` — `isHttpUrl`/`safeHttpUrl` URL-scheme guards used by content/learning/plan validation and external links, plus `urlHostLabel` for safe hostname chips.
- `src/lib/review.ts` — `getWeekStart` (Monday 00:00 local) and `formatWeekRange` for `/review`.
- `src/lib/focus-timer.ts` — Pure focus timer state helpers (normalize target, start/pause/resume/stop/reconcile, elapsed/remaining/progress, duration rounding, clock formatting/badge, defensive deserialize).
- `src/lib/storage.ts` and `src/lib/drafts.ts` — Best-effort localStorage read/write/remove wrappers and defensive JSON draft parsing/save/clear with journal/content draft keys.
- `src/lib/env.ts` — Zod validation for `DATABASE_URL` (PostgreSQL scheme), `BETTER_AUTH_SECRET` (min 32 chars), `BETTER_AUTH_URL` (valid URL); `getEnv()` throws an aggregated message on failure.
- `src/instrumentation.ts` — Next.js startup hook; validates env on the Node.js runtime and exits with code 1 on invalid config; skipped for edge runtime and `NEXT_PHASE === "phase-production-build"` so offline builds pass.
- `src/lib/auth.ts` — Better Auth server instance configured with the Prisma adapter, email/password enabled, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
- `src/lib/auth-server.ts` — `requireSession()` helper that resolves the Better Auth session from Next.js request headers.
- `src/lib/auth-client.ts` — Better Auth React client (`signIn`, `signUp`, `signOut`, `useSession`).

Route handlers own validation/persistence; reusable domain logic is extracted into focused helpers (`capture`, `transitions`, `focus-timer`, `drafts`, `review`, `url`, `api`) for unit testing rather than a full service/repository layer.

### 4. Database layer (`prisma`)

PostgreSQL with Prisma migrations. Better Auth models (`User`, `Session`, `Account`, `Verification`) coexist with application models (`Project` with `kind`/`clientName`, `Task` with `completedAt`, `WorkSession` with `category`, `DailyPlanItem`, `LearningItem`, `ContentIdea` with `publishedAt`/`publishedUrl`). See `system-design.md` for relationships and `data-flow.md` for access patterns. `prisma/seed.mjs` creates an idempotent demo user and sample workspace data (2 projects incl. personal/freelance with client, 5 tasks with one completed/timestamped, 1 work session, 3 content ideas with one published/URL/timestamped, 6 today plan blocks across six areas with a reading link, 4 learning items with 1 completed) via `npm run db:seed`. Migrations and seed were verified against local PostgreSQL (including a fresh temporary database and idempotent re-seed).

### 5. External integrations

Currently implemented external calls are browser-side only:

- Open-Meteo current weather API (`https://api.open-meteo.com/v1/forecast`) after explicit user opt-in to browser geolocation.
- BigDataCloud reverse geocoding API (`https://api.bigdatacloud.net/data/reverse-geocode-client`) for city name lookup.

Notion, GitHub, AI provider adapters, publishing integrations and a CLI are **not implemented**; they exist only as design notes/roadmap items in `docs/INTEGRATIONS.md` and `docs/ROADMAP.md`. See `integrations.md`.

## Deployment architecture

- **CI** (`.github/workflows/ci.yml`): on push/PR to `main`, runs on `ubuntu-latest` with Node 22: `npm ci`, `npm run db:generate`, typecheck, lint, test, build, then uploads `.next/` as an artifact. No database service or env vars are provisioned; tests mock Prisma/auth and build succeeds without env vars.
- **Deploy** (`.github/workflows/deploy.yml`): triggered by CI `workflow_run` completion and only runs when CI succeeded for a push on `main`; checks out the tested commit, installs deps, generates Prisma client, runs `npm run db:deploy` with the `DATABASE_URL` secret, then deploys to Vercel using `amondnet/vercel-action@v20` with secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. A `production-deploy` concurrency group prevents overlapping deploys.
- Application configuration is via environment variables documented in `.env.example`: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`; seed overrides `SEED_USER_*` are optional. Runtime env validation happens at Node server startup, not at build time.
- `next.config.ts` is empty (default Next.js behavior). Default dev/prod port is 3000, matching the example `BETTER_AUTH_URL`.
- Vercel runtime env vars and database provisioning are external to this repository and undocumented; unknown whether production matches `.env.example`.

## Boundaries and known gaps

- Authorization is enforced inside each route handler via `requireSession()` and `userId` scoping; there is no Next.js middleware or centralized route protection.
- Ownership checks are performed before mutations, returning 404 for records owned by other users.
- CRUD routes wrap handlers with `withRouteErrorHandling` and use `jsonError`; `/api/capture` has its own try/catch and custom 500 message. Errors are logged via `console.error` only (no structured logging/observability).
- List endpoints support `limit`/`offset` and return `meta`, but the UI does not expose pagination and search/filters (tasks, projects, journal, content) only inspect the loaded first 100 records; `/plan` fetches plan blocks by selected local date and loads the first 100 learning/project/session records.
- No rate limiting, audit log, or CSP configured.
- No end-to-end tests, component/page tests, browser automation, live-DB integration tests, or coverage thresholds exist; local migrations/seed and pages/APIs were verified manually with PostgreSQL/curl.
- Focus timer state, form drafts, and last-used project live in browser localStorage only (best-effort, device-local, no account sync). Weekly review uses server local timezone; legacy done/published rows were backfilled from `updatedAt`. Daily plan has no calendar view, drag-and-drop, recurring blocks, auto carry-over, or structural linking between learning items and plan blocks; plan-block reference links store raw URLs shown by hostname without fetching title/preview metadata; the study guardrail is advisory only (never blocks saves). `Project.kind` defaults existing rows to `PERSONAL` and `WorkSession.category` defaults existing rows to `BUILD` via migration.
- The `AppShell` quick-capture dialog uses its own overlay/autofocus/Escape handling instead of the shared focus-trapped `Modal`; the focus timer dialog uses shared `Modal` with `focusKey` for internal view changes.
- `docs/PRODUCT.md` mentions entities (`IntegrationConnection`, `SyncEvent`, `Asset`, `DailyReview`) that are **not** present in the Prisma schema.
- No known production deployment URL or environment topology is documented in the repository; deployment details beyond the Vercel workflow are unknown.
