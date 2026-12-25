# System Design

## High-level architecture

SoloOS is a monolithic Next.js 15 App Router application:

```
Browser
  ├── Server-rendered dashboard (RSC: /) ──► Prisma ──► PostgreSQL
  ├── Client pages (/projects, /tasks, /journal, /content)
  │        └── fetch JSON ──► Next.js Route Handlers ──► Prisma ──► PostgreSQL
  ├── Auth UI (/sign-in, /sign-up) ──► Better Auth client ──► /api/auth/[...all] ──► Prisma ──► PostgreSQL
  └── LocalWeatherCard ──► Open-Meteo + BigDataCloud (direct browser requests)
```

- **Server Components**: only the dashboard root page (`src/app/page.tsx`) loads data on the server.
- **Client Components**: all CRUD screens are client-rendered and call `/api/*` routes.
- **Route Handlers**: own validation, authentication, ownership checks, and Prisma access; CRUD handlers are wrapped in shared error handling.
- **Better Auth**: handles registration, login, sessions, and session lookup through the `User`/`Session`/`Account`/`Verification` tables.
- **Startup hook**: `src/instrumentation.ts` validates required env vars on Node server start and exits on invalid configuration.

## Data model

Defined in `prisma/schema.prisma` (PostgreSQL, `cuid()` IDs, timestamped records).

### Authentication models (Better Auth)

- **User** (`@@map("user")`): `id`, `name`, `email` (unique), `emailVerified`, `image`, timestamps. Has many sessions, accounts, verifications, projects, tasks, work sessions, content ideas.
- **Session** (`@@map("session")`): token (unique), expiry, IP/user agent, belongs to `User` with `onDelete: Cascade`.
- **Account** (`@@map("account")`): external/provider account data, password field for credential auth, tokens/scopes, belongs to `User` with `onDelete: Cascade`.
- **Verification** (`@@map("verification")`): identifier/value/expiry, optional `User` relation with `onDelete: SetNull`.

### Application models

- **Project**: `name`, optional `description`, optional `repoUrl`, `status` string default `"ACTIVE"` (route validation restricts updates to `ACTIVE | ARCHIVED`), owned by `User` (cascade delete). Has many `Task`s and `WorkSession`s.
- **Task**: `title`, optional `description`, `status` enum `TaskStatus` (`TODO`, `IN_PROGRESS`, `DONE`, default `TODO`), integer `priority` 1–5 (schema default 2, lower is ordered first), belongs to `Project` (cascade delete) and `User` (cascade delete).
- **WorkSession**: `summary`, optional `details`, `learnings`, `blockers`, `startedAt`, optional `durationMin`, optional `Project` (`onDelete: SetNull`), belongs to `User` (cascade delete). Has many `ContentIdea`s.
- **ContentIdea**: `title`, optional `source`, `angle`, `platform`, `draft`; `format` enum `ContentFormat` (`SHORT_VIDEO`, `CAROUSEL`, `TEXT_POST`, `THREAD`, `NEWSLETTER`, default `SHORT_VIDEO`); `status` enum `ContentStatus` (`IDEA`, `DRAFT`, `READY_TO_RECORD`, `RECORDED`, `EDITING`, `READY_TO_PUBLISH`, `PUBLISHED`, default `IDEA`); optional `WorkSession` (`onDelete: SetNull`); belongs to `User` (cascade delete).

Schema-level enums ensure `TaskStatus`, `ContentStatus`, and `ContentFormat` values are valid; route-level Zod schemas repeat the allowed values for validation.

## Request lifecycle

### Server-rendered dashboard (`GET /`)

1. `Home` Server Component calls `requireSession()`.
2. If no session, redirects to `/sign-in`.
3. Computes `startOfDay` using server local midnight (`new Date()` with `setHours(0, 0, 0, 0)`).
4. Runs 12 Prisma queries in parallel scoped by `session.user.id`:
   - 4 preview lists: up to 5 projects with task counts (ordered `updatedAt desc`), up to 6 incomplete tasks (priority asc, createdAt desc, with project), up to 4 recent work sessions (startedAt desc, with project), up to 5 recent content ideas (updatedAt desc);
   - 5 total counts: projects, open tasks (`status != DONE`), in-progress tasks (`status = IN_PROGRESS`), work sessions, content ideas;
   - 3 today counts: work sessions with `startedAt >= startOfDay`, tasks with `status = DONE` and `updatedAt >= startOfDay`, content ideas with `createdAt >= startOfDay`.
5. Maps records to view props and renders `<AppShell><Dashboard .../></AppShell>`, passing `stats` and `today` summaries plus user name/email.
6. `Dashboard` renders stat cards, today's summary, onboarding checklist progress (project → session → idea) when any step is incomplete, focus tasks, project/pipeline previews, and recent sessions.

Today's completed-task count is an approximation using `updatedAt >= startOfDay`, since there is no dedicated completion timestamp or `DailyReview` model.

### API requests

Standard CRUD handler flow (e.g. `POST /api/tasks`):

1. Handler is wrapped with `withRouteErrorHandling` (`src/lib/api.ts`); unexpected errors are logged with `console.error` and return `500 { error: "Internal server error" }`.
2. `requireSession()` → `auth.api.getSession({ headers })`; return `401 { error: "Unauthorized" }` if absent.
3. Parse JSON body and validate with Zod `safeParse`; return `400 { error, details }` on failure via `jsonError`.
4. Validate related-record ownership when IDs are supplied or changed (project, work session); return `404` if not owned/missing.
5. Mutate or query through the `prisma` singleton, always scoped by `session.user.id`.
6. Return JSON: success `{ data: ... }` (create → `201`, others `200`); delete returns `{ data: { id } }`.
7. List endpoints (`GET /api/projects`, `/api/tasks`, `/api/sessions`, `/api/content`) use `parsePagination(searchParams)` (`limit` default 100, max 200, invalid falls back to default; `offset` default 0, invalid/negative falls back to 0) and return `{ data, meta: { limit, offset } }`. Unknown `?status=` values are ignored by `GET /api/tasks`.
8. `/api/capture` is separate: it has its own `try/catch` and returns `500 { error: "Unable to save capture" }` on persistence failure.

### Authentication and environment

- Better Auth mounted at `/api/auth/[...all]`.
- Email/password enabled. Sign-up form collects name, email, password (min 8 chars client-side); `src/app/sign-in/page.tsx` and `sign-up/page.tsx` use Better Auth client calls then navigate to `/`.
- `ProfileMenu` calls `signOut()` and redirects to `/sign-in`.
- Better Auth configuration reads `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`; `DATABASE_URL` is required by Prisma.
- `src/lib/env.ts` defines Zod validation: `DATABASE_URL` must start with `postgres://` or `postgresql://`, `BETTER_AUTH_SECRET` must be at least 32 characters, `BETTER_AUTH_URL` must be a valid URL. Missing variables are reported as `Required`.
- `src/instrumentation.ts` calls `getEnv()` on Node runtime startup unless `NEXT_PHASE === "phase-production-build"`; invalid config logs the aggregated issues and exits with code `1`. Edge runtime skips validation. `next build` still runs without env vars, though Better Auth logs default-secret/base-URL warnings during static page data collection.
- `prisma/seed.mjs` (`npm run db:seed`) creates or reuses a demo user with a hashed credential account, plus sample workspace records idempotently (skips samples when a `SoloOS` project exists for that user).

## Authorization model

- Single-tenant-per-user data isolation enforced in application code (no row-level security in PostgreSQL).
- Every resource query/mutation filters by `userId` (or verifies ownership before update/delete via `findFirst({ where: { id, userId } })`).
- Parent IDs (`projectId`, `workSessionId`) are verified to belong to the session user before linkage; clearing a link (`null`) skips the ownership lookup.
- Dashboard data and server pages rely on the session check; client pages check HTTP 401 and redirect.
- No admin roles, teams, or sharing exist.

## Quick capture behavior (`POST /api/capture`)

Input schema in `src/lib/capture.ts`: `{ text: string (trimmed, 1–5000), kind: "WORK_NOTE" | "CONTENT_IDEA" | "TASK" | "LEARNING" }`.

- `CONTENT_IDEA` → creates `ContentIdea` with `title = text.slice(0, 120)`, `source = text`, default `format: SHORT_VIDEO`, `status: IDEA`.
- `TASK` → finds the user's most recently updated project; if none, returns `409 { error: "Create a project before capturing a task" }`. Otherwise creates `Task` with `title = text.slice(0, 180)`, `description = text`.
- `WORK_NOTE` → creates `WorkSession` with `summary = text.slice(0, 180)`, `details = text`.
- `LEARNING` → creates `WorkSession` with `summary = text.slice(0, 180)`, `learnings = text`.
- Response shape differs from CRUD routes: `201 { id, type }` where `type` is `"content" | "task" | "work-session"`.

## UI architecture

- Dark-first Tailwind CSS v4 utility styling with shared dark palette (`#07090f` page, `#0d111a` surfaces, violet accents) and custom keyframes in `src/app/globals.css` (`animate-solo-fade/rise/dialog`, `solo-card` hover, reduced-motion support). System font stack; no external font dependency.
- `AppShell` (`src/components/app-shell.tsx`) wraps every authenticated page:
  - fixed desktop sidebar with brand, nav, quick capture, daily-loop note, profile menu;
  - mobile top bar + bottom navigation and floating quick-capture button;
  - global quick-capture modal with capture-type cards (`WORK_NOTE`, `CONTENT_IDEA`, `TASK`, `LEARNING`), character count, `⌘/Ctrl + Enter` submit, Escape/overlay close, and error/success states; keyboard shortcut `C` opens it when not typing. It uses its own focus/escape handling rather than the shared `Modal`;
  - profile data passed from server page or resolved via client `useSession()` on client pages;
  - optional `onCaptured` callback plus `router.refresh()` after successful capture; success toast via shared `Toast`/`useToast`.
- Shared `Modal` (`src/components/modal.tsx`) provides a focus-trapped dialog (`role="dialog"`, `aria-modal`, `aria-labelledby`, optional `aria-describedby`), initial focus on `[data-autofocus]` or first focusable element, Tab cycling, Escape/overlay close, and focus restoration. `ConfirmDialog` (`src/components/confirm-dialog.tsx`) builds a delete confirmation with pending state and inline error (`role="alert"`), preventing background close while pending. `Toast` (`src/components/toast.tsx`) renders `role="status"` success feedback and auto-dismisses via `useToast`.
- `Dashboard` (`src/components/dashboard.tsx`) is a server-compatible component (no client hooks). It renders the greeting/date header, compact `LocalWeatherCard`, accurate stat cards, today's summary, onboarding `GettingStarted` checklist with completion state, today's focus tasks, recent projects with task counts, content pipeline preview, recent work sessions, and the daily-loop card. Panel actions navigate to feature pages.
- `AuthLayout` (`src/components/auth-layout.tsx`) provides a split-panel marketing/brand side and form area used by sign-in and sign-up pages.
- Feature pages:
  - `/projects`: create with name/description/repoUrl; card grid with task count, active/archived badge, edit modal (all fields incl. status/archive), search, delete confirmation.
  - `/tasks`: create with title/project/priority 1–5; three-column status board (To do / In progress / Done) with per-card status select, edit modal (title/description/status/priority/project), project filter, search, delete confirmation.
  - `/journal`: create session with summary/details/learnings/blockers/duration/project; timeline cards with all details; edit modal for all fields; "Turn into content idea" modal prefills title/format/angle/source and posts a linked `ContentIdea`; delete confirmation.
  - `/content`: create with title/format; stage counters, status filter pills, search; cards with status select, linked-session display, draft preview; edit modal (title/format/status/source/angle/draft/platform/workSessionId); delete confirmation.
- `ProfileMenu` (`src/components/profile-menu.tsx`) supports upward/downward placement, outside-click/Escape close, sign-out loading and error state.
- `LocalWeatherCard` computes local time from browser timezone, offers opt-in geolocation weather, handles loading/errors/permissions, and renders compact/full variants. It calls Open-Meteo and BigDataCloud directly from the browser (see `integrations.md`).

## Non-functional characteristics and limitations

- **Validation**: Zod on all write endpoints; max lengths enforced. List query filters/pagination are parsed defensively with fallbacks.
- **Error handling**: CRUD routes log unexpected errors and return a generic 500 through `withRouteErrorHandling`; no structured logging, tracing, or observability.
- **Transactions**: None used; operations are single-statements apart from ownership-check-then-mutate sequences (small TOCTOU window, low risk in current app).
- **Pagination**: API list endpoints support `limit`/`offset` with default 100/max 200 and return `meta`; UI has no pagination controls and client search/filter operates on the loaded first page (100 records). Dashboard preview lists use fixed `take` and counts are exact.
- **Security**: CSRF/session protections delegated to Better Auth; no rate limiting, audit log, middleware, or CSP configured. Env vars are validated at Node startup; `.env.example` placeholder secret satisfies length but must be replaced.
- **Performance**: Prisma singleton prevents dev connection exhaustion; no query caching strategy beyond `force-dynamic` dashboard.
- **Extensibility**: Route handlers currently contain validation and persistence directly; planned integrations would require new models/services not yet present. There is no `DailyReview` model; today's summary is derived from timestamps with the daily-boundary approximation noted above.
