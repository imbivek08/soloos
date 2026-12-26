# Architecture Overview

## Application purpose

SoloOS is a web workspace for solo builders and technical creators. It connects day-to-day building work (projects, tasks, work sessions) to a content pipeline (ideas through publishing). The product thesis and intended workflows are documented in `docs/PRODUCT.md`; the current codebase implements the Phase 0 foundation plus the "Daily Driver" milestone (complete editing flows, journal→content conversion, accurate dashboard counts/summary, onboarding/search/filter polish, and foundation hardening) and the "Focus & Flow" milestone (device-local focus timer → prefilled work session → optional linked idea, project-aware quick capture, journal search/filter + local draft autosave, and a weekly `/review` page backed by `Task.completedAt` / `ContentIdea.publishedAt` + optional `publishedUrl`), as described in `docs/planning/next-features.md`.

## Current technology stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js `15.5.31` (App Router) | React `19.3.1` |
| Language | TypeScript `5.9.3` | `strict: true`, path alias `@/*` → `src/*` |
| Styling | Tailwind CSS `4.3.5` via `@tailwindcss/postcss` | Imported with `@import "tailwindcss"` in `src/app/globals.css` |
| Icons | `lucide-react` | Used across shell, dashboard, dialogs, and forms |
| Database | PostgreSQL | Accessed only through Prisma |
| ORM | Prisma `6.19.3` | Schema at `prisma/schema.prisma`, migrations at `prisma/migrations/20261222000000_init`, `20261226000000_focus_and_flow`, and `20261226000001_backfill_content_timestamps`, seed at `prisma/seed.mjs` |
| Authentication | Better Auth `1.7.31` | Email + password, Prisma adapter |
| Validation | Zod `3.25.76` | Shared capture schema, env schema, route-local schemas |
| Testing | Vitest `5.1.2` | Node environment, tests colocated with source |
| Package manager | npm | `package-lock.json` committed |
| CI/CD | GitHub Actions | CI workflow + CI-gated Vercel deploy workflow with migrations |

No Docker, infrastructure-as-code, container config, or reverse-proxy configuration exists in the repository.

## Runtime components

### 1. Next.js App Router UI (`src/app`, `src/components`)

- **`/` (Dashboard)** — Server Component. Calls `requireSession()`, redirects unauthenticated users to `/sign-in`, then runs parallel Prisma preview queries and accurate `count()` queries (total projects, open/in-progress tasks, work sessions, content ideas, plus today's sessions/`completedAt` tasks/new ideas relative to server local midnight). Marked `dynamic = "force-dynamic"`. Wraps the server-rendered `Dashboard` in the shared client `AppShell` and passes user name/email for the profile menu.
- **`/review` (Weekly review)** — Server Component marked `dynamic = "force-dynamic"`. Calls `requireSession()` (redirects to `/sign-in` if absent), computes Monday 00:00 server-local week start with `getWeekStart`, then queries tasks with `completedAt >= weekStart`, content ideas with `publishedAt >= weekStart`, work sessions with `startedAt >= weekStart`, plus counts of open tasks and unpublished ideas. Renders metric cards, open-loop links, completed-task and published-content panels (with `safeHttpUrl` external links), work-session summaries/total focus minutes, and empty states inside `AppShell`.
- **`/projects`, `/tasks`, `/journal`, `/content`** — Client Components rendered inside the shared `AppShell`. Fetch data from the corresponding REST API routes, redirect to `/sign-in` on HTTP 401, and refresh after writes or global quick captures. Each supports create, full edit via shared modal, delete via shared confirmation dialog, and inline search/filter controls. Journal adds project filter + draft autosave/restore/discard and journal→linked content conversion; content adds `publishedUrl` editing/display plus create/edit draft autosave. Task status changes stamp/clear `completedAt`; content publish changes stamp/clear `publishedAt`.
- **`/sign-in`, `/sign-up`** — Client Components using the Better Auth React client (`src/lib/auth-client.ts`) and shared split-panel `AuthLayout`.
- **`not-found.tsx`** — Static 404 page.
- **Shared shell (`src/components/app-shell.tsx`)** — Client wrapper for all authenticated pages: desktop sidebar (scrollable), mobile header + 6-item bottom nav including `/review`, profile menu, focus-timer triggers in sidebar/mobile header, global project-aware quick-capture modal (sidebar/mobile/FAB/`C` shortcut), and success toast. Quick capture loads owned projects, defaults to the last-used/owned project (`soloos:last-project-id`), remembers choices, hides the picker for content ideas, and gives project-specific landing feedback. It takes an optional `onCaptured` callback so client pages reload their data; server pages rely on `router.refresh()`.
- **Focus timer (`src/components/focus-timer.tsx`)** — `useFocusTimer` hook persists timer state in localStorage (`soloos:focus-timer:v1`), ticks every second while running, reconciles on visibility/focus/pageshow, and caps elapsed time at the target. `FocusTimerTrigger` shows status badges; `FocusTimerDialog` uses shared `Modal` with `focusKey` across timer → prefilled session form → logged → optional linked idea views, posting to `/api/sessions` and `/api/content`.
- **Shared UI primitives** — `Modal` (focus trap, `[data-autofocus]`, optional `focusKey` refocus for internal view swaps, Escape/overlay close, focus restore, `aria-describedby`), `ConfirmDialog` (replaces browser `confirm()`), `Toast`/`useToast` (success feedback), plus `AuthLayout`, `ProfileMenu`, and `LocalWeatherCard`.

### 2. HTTP API (`src/app/api`)

All resource routes follow Next.js Route Handler conventions and are implemented under `src/app/api`:

| Route | Methods | Purpose |
|---|---|---|
| `/api/auth/[...all]` | GET, POST | Better Auth handler via `toNextJsHandler(auth)` |
| `/api/capture` | POST | Quick capture into `ContentIdea`, `Task`, or `WorkSession` with optional owned `projectId` |
| `/api/projects` | GET, POST | List (counts, `?limit`/`?offset`) and create projects |
| `/api/projects/[projectId]` | PATCH, DELETE | Update (incl. archive/reactivate) or delete an owned project |
| `/api/tasks` | GET, POST | List (optional `?status=`, pagination) and create tasks (stamps `completedAt` if created `DONE`) |
| `/api/tasks/[taskId]` | PATCH, DELETE | Update/delete owned task; status transitions set/clear `completedAt` |
| `/api/sessions` | GET, POST | List (with project, pagination) and create work sessions |
| `/api/sessions/[sessionId]` | PATCH, DELETE | Update or delete an owned work session |
| `/api/content` | GET, POST | List (with linked session, pagination) and create content ideas (stamps `publishedAt` when `PUBLISHED`; validates `publishedUrl`) |
| `/api/content/[contentId]` | PATCH, DELETE | Update/delete owned content idea; status transitions set/clear `publishedAt`, nullable http/https `publishedUrl` |

There are no GET-by-id endpoints for projects, tasks, sessions, or content; list endpoints return collections for the signed-in user. There are no UI pagination controls yet; list clients load the default first 100 records and search/filter client-side.

### 3. Domain and foundation (`src/lib`, `src/instrumentation.ts`)

- `src/lib/prisma.ts` — PrismaClient singleton cached on `globalThis` outside production.
- `src/lib/capture.ts` — Zod schema for quick-capture payloads (`text` trimmed 1–5000 chars, `kind` enum `WORK_NOTE | CONTENT_IDEA | TASK | LEARNING`, optional trimmed non-empty `projectId`).
- `src/lib/api.ts` — Shared API helpers: `jsonError`, `withRouteErrorHandling` (logs unexpected errors and returns `500 { error: "Internal server error" }`), `parsePagination` (limit default 100, max 200; offset default 0; invalid values fall back).
- `src/lib/transitions.ts` — `resolveCompletedAt`/`resolvePublishedAt` timestamp transition rules for `Task.completedAt` and `ContentIdea.publishedAt` (stamp on entering final status, clear on leaving, untouched when status omitted).
- `src/lib/url.ts` — `isHttpUrl`/`safeHttpUrl` URL-scheme guards used by content validation and external `publishedUrl` links.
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

PostgreSQL with Prisma migrations. Better Auth models (`User`, `Session`, `Account`, `Verification`) coexist with application models (`Project`, `Task` with `completedAt`, `WorkSession`, `ContentIdea` with `publishedAt`/`publishedUrl`). See `system-design.md` for relationships and `data-flow.md` for access patterns. `prisma/seed.mjs` creates an idempotent demo user and sample workspace data (2 projects, 5 tasks with one completed/timestamped, 1 work session, 3 content ideas with one published/URL/timestamped) via `npm run db:seed`. Migrations and seed were verified against local PostgreSQL.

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
- List endpoints support `limit`/`offset` and return `meta`, but the UI does not expose pagination and search/filters (tasks, projects, journal, content) only inspect the loaded first 100 records.
- No rate limiting, audit log, or CSP configured.
- No end-to-end tests, component/page tests, browser automation, live-DB integration tests, or coverage thresholds exist; local migrations/seed and pages/APIs were verified manually with PostgreSQL/curl.
- Focus timer state, form drafts, and last-used project live in browser localStorage only (best-effort, device-local, no account sync). Weekly review uses server local timezone; legacy done/published rows were backfilled from `updatedAt`.
- The `AppShell` quick-capture dialog uses its own overlay/autofocus/Escape handling instead of the shared focus-trapped `Modal`; the focus timer dialog uses shared `Modal` with `focusKey` for internal view changes.
- `docs/PRODUCT.md` mentions entities (`IntegrationConnection`, `SyncEvent`, `Asset`, `DailyReview`) that are **not** present in the Prisma schema.
- No known production deployment URL or environment topology is documented in the repository; deployment details beyond the Vercel workflow are unknown.
