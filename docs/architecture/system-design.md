# System Design

## High-level architecture

SoloOS is a monolithic Next.js 15 App Router application:

```
Browser
  ├── Server-rendered dashboard (RSC: /) ──► Prisma ──► PostgreSQL
  ├── Server-rendered weekly review (RSC: /review) ──► Prisma ──► PostgreSQL
  ├── Client pages (/plan, /projects, /tasks, /journal, /content)
  │        ├── fetch JSON ──► Next.js Route Handlers ──► Prisma ──► PostgreSQL
  │        └── localStorage (focus timer, last project, form drafts)
  ├── Auth UI (/sign-in, /sign-up) ──► Better Auth client ──► /api/auth/[...all] ──► Prisma ──► PostgreSQL
  └── LocalWeatherCard ──► Open-Meteo + BigDataCloud (direct browser requests)
```

- **Server Components**: the dashboard (`src/app/page.tsx`) and weekly review (`src/app/review/page.tsx`) load data on the server.
- **Client Components**: CRUD screens (including `/plan`) are client-rendered and call `/api/*` routes; the shared `AppShell` also hosts focus timer and quick-capture UI with browser-local persistence.
- **Route Handlers**: own validation, authentication, ownership checks, timestamp transitions, and Prisma access; CRUD handlers are wrapped in shared error handling.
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

- **Project**: `name`, optional `description`, optional `repoUrl`, `kind` enum `ProjectKind` (`PERSONAL`, `FREELANCE`, default `PERSONAL`), optional `clientName`, `status` string default `"ACTIVE"` (route validation restricts updates to `ACTIVE | ARCHIVED`), owned by `User` (cascade delete). Has many `Task`s, `WorkSession`s, and `DailyPlanItem`s.
- **Task**: `title`, optional `description`, `status` enum `TaskStatus` (`TODO`, `IN_PROGRESS`, `DONE`, default `TODO`), integer `priority` 1–5 (schema default 2, lower is ordered first), optional `completedAt` timestamp stamped when entering `DONE` and cleared when leaving, belongs to `Project` (cascade delete) and `User` (cascade delete).
- **WorkSession**: `summary`, optional `details`, `learnings`, `blockers`, `category` enum `JournalCategory` (`BUILD`, `LEARNING`, `READING`, `WRITING`, `CONTENT`, default `BUILD`), `startedAt`, optional `durationMin`, optional `Project` (`onDelete: SetNull`), belongs to `User` (cascade delete). Has many `ContentIdea`s.
- **DailyPlanItem**: `title`, optional `resourceUrl` (http/https URL, max 500 in route validation; nullable to clear on update), `area` enum `PlanArea` (`PERSONAL`, `FREELANCE`, `LEARNING`, `CONTENT`, `READING`, `WRITING`), `date` local date key string `YYYY-MM-DD`, `status` enum `PlanStatus` (`TODO`, `DONE`, default `TODO`), optional `completedAt` timestamp stamped when entering `DONE` and cleared when leaving, optional `Project` (`onDelete: SetNull`), belongs to `User` (cascade delete); indexes on `(userId, date)` and `(userId, status)`.
- **LearningItem**: `title`, optional `notes`, optional `resourceUrl` (http/https URL, max 500 in route validation), optional `nextAction`, `status` enum `LearningStatus` (`PLANNED`, `LEARNING`, `PRACTICING`, `COMPLETED`, default `PLANNED`), optional `completedAt` timestamp stamped when entering `COMPLETED` and cleared when leaving, belongs to `User` (cascade delete); index on `(userId, status)`.
- **ContentIdea**: `title`, optional `source`, `angle`, `platform`, `draft`, optional `publishedUrl` (http/https URL, max 500 in route validation), optional `publishedAt` timestamp stamped when entering `PUBLISHED` and cleared when leaving; `format` enum `ContentFormat` (`SHORT_VIDEO`, `CAROUSEL`, `TEXT_POST`, `THREAD`, `NEWSLETTER`, default `SHORT_VIDEO`); `status` enum `ContentStatus` (`IDEA`, `DRAFT`, `READY_TO_RECORD`, `RECORDED`, `EDITING`, `READY_TO_PUBLISH`, `PUBLISHED`, default `IDEA`); optional `WorkSession` (`onDelete: SetNull`); belongs to `User` (cascade delete).

Migrations: `20261226000000_focus_and_flow` adds `Task.completedAt`, `ContentIdea.publishedAt`, and `ContentIdea.publishedUrl`; `20261226000001_backfill_content_timestamps` sets missing timestamps from `updatedAt` for pre-existing `DONE`/`PUBLISHED` rows; `20261226053010_life_areas_and_plan` creates `ProjectKind`/`JournalCategory`/`PlanArea`/`PlanStatus`/`LearningStatus` enums, adds `Project.kind` (default `PERSONAL`) + `Project.clientName`, `WorkSession.category` (default `BUILD`), and `DailyPlanItem`/`LearningItem` tables with indexes and FKs (`projectId` `SetNull`, `userId` cascade); `20261227021422_plan_item_resource_url` adds optional `DailyPlanItem.resourceUrl`. Schema-level enums ensure status/format/area/category values are valid; route-level Zod schemas repeat the allowed values for validation.

## Request lifecycle

### Server-rendered dashboard (`GET /`)

1. `Home` Server Component calls `requireSession()`.
2. If no session, redirects to `/sign-in`.
3. Computes `startOfDay` using server local midnight (`new Date()` with `setHours(0, 0, 0, 0)`).
4. Runs 15 Prisma queries in parallel scoped by `session.user.id`:
   - 6 preview/select lists: up to 5 projects with task counts (ordered `updatedAt desc`), up to 6 incomplete tasks (priority asc, createdAt desc, with project), up to 4 recent work sessions (startedAt desc, with project), up to 5 recent content ideas (updatedAt desc), all of today's plan items (`date = localDateKey()`, with project `{id,name,kind}`, createdAt asc), up to 4 open learning items (`status != COMPLETED`, updatedAt desc);
   - 5 total counts: projects, open tasks (`status != DONE`), in-progress tasks (`status = IN_PROGRESS`), work sessions, content ideas;
   - 3 today counts: work sessions with `startedAt >= startOfDay`, tasks with `completedAt >= startOfDay`, content ideas with `createdAt >= startOfDay`;
   - 1 open learning count: learning items with `status != COMPLETED`.
5. Maps records to view props and renders `<AppShell><Dashboard .../></AppShell>`, passing `stats`, `today`, `planItems` (including `resourceUrl`), `openLearning`/`learningOpenCount`, and project `kind`/`clientName` plus user name/email.
6. `Dashboard` renders stat cards, today's summary (with a Weekly review link), plan/learning indicator pills, onboarding checklist progress (project → session → idea) when any step is incomplete, today's plan panel with `needsProjectBlock` guardrail alert, safe clickable link host chips, learning-in-motion panel, focus tasks, project/pipeline previews with project kind badges/client names, and recent sessions.

Today's completed-task count uses `Task.completedAt` (legacy done rows backfilled from `updatedAt` during migration), so editing a done task's title no longer makes it look newly completed. Today's plan uses `localDateKey()` (server local calendar day) and shows the guardrail when any `LEARNING` block is planned without a `PERSONAL`/`FREELANCE` block.

### Server-rendered weekly review (`GET /review`)

1. `WeeklyReviewPage` Server Component (`src/app/review/page.tsx`, `dynamic = "force-dynamic"`) calls `requireSession()` and redirects to `/sign-in` if absent.
2. Computes `weekStart = getWeekStart(now)` (Monday 00:00 in server local time), `weekStartKey = localDateKey(weekStart)`, `todayKey = localDateKey(now)`, and `weekLabel = formatWeekRange(weekStart, now)`.
3. Runs 9 owned queries in parallel:
   - tasks with `completedAt >= weekStart` (with project, ordered `completedAt desc`);
   - content ideas with `publishedAt >= weekStart` (ordered `publishedAt desc`);
   - work sessions with `startedAt >= weekStart` (with project, ordered `startedAt desc`);
   - plan items with `date >= weekStartKey && date <= todayKey` (with project, ordered `date asc, createdAt asc`);
   - learning items with `completedAt >= weekStart` (ordered `completedAt desc`);
   - counts of open tasks (`status != DONE`), unpublished ideas (`status != PUBLISHED`), open learning items (`status != COMPLETED`), and today's open plan blocks (`date = todayKey, status != DONE`).
4. Sums `durationMin` for week sessions (nulls ignored); computes done plan-block count, per-area plan progress (`PLAN_AREAS`), and journal session counts per `JournalCategory`; renders 4 metrics (work sessions/focus minutes, completed tasks, published content, plan blocks done), open-loop links (open tasks, pipeline, today's open plan blocks, open learning), life-area breakdown and journal category counts, completed-task/published-content/learning panels (external links passed through `safeHttpUrl`), plan-block and session entries with category badges, and empty states inside `AppShell`.

### API requests

Standard CRUD handler flow (e.g. `POST /api/tasks`):

1. Handler is wrapped with `withRouteErrorHandling` (`src/lib/api.ts`); unexpected errors are logged with `console.error` and return `500 { error: "Internal server error" }`.
2. `requireSession()` → `auth.api.getSession({ headers })`; return `401 { error: "Unauthorized" }` if absent.
3. Parse JSON body and validate with Zod `safeParse`; return `400 { error, details }` on failure via `jsonError`.
4. Validate related-record ownership when IDs are supplied or changed (project, work session); return `404` if not owned/missing.
5. Apply timestamp transition rules where relevant: `Task.completedAt` / `DailyPlanItem.completedAt` are stamped when entering `DONE` and cleared when leaving; `ContentIdea.publishedAt` / `LearningItem.completedAt` are stamped when entering `PUBLISHED` / `COMPLETED` and cleared when leaving; timestamps are left untouched when `status` is omitted. `ContentIdea.publishedUrl`, `LearningItem.resourceUrl`, and `DailyPlanItem.resourceUrl` validate as http/https URLs ≤500 chars (learning/plan URLs are nullable on update to clear); learning `notes` max 10000 and `nextAction` max 500. `GET /api/plan` validates `date`/`before`/`status` (`date`+`before` conflict or invalid date/status → 400), orders `date asc, createdAt asc`, includes project `{ id, name, kind }` and `resourceUrl`; plan create/update validates optional linked project ownership.
6. Mutate or query through the `prisma` singleton, always scoped by `session.user.id`.
7. Return JSON: success `{ data: ... }` (create → `201`, others `200`); delete returns `{ data: { id } }`.
8. List endpoints (`GET /api/projects`, `/api/tasks`, `/api/sessions`, `/api/content`, `/api/plan`, `/api/learning`) use `parsePagination(searchParams)` (`limit` default 100, max 200, invalid falls back to default; `offset` default 0, invalid/negative falls back to 0) and return `{ data, meta: { limit, offset } }`. Unknown `?status=` values are ignored by `GET /api/tasks`; `GET /api/plan` rejects invalid filter values with `400`; `GET /api/learning` orders by `status asc, updatedAt desc`.
9. `/api/capture` is separate: it has its own `try/catch` and returns `500 { error: "Unable to save capture" }` on persistence failure; it validates optional project ownership before capture-level transitions.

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
- Parent IDs (`projectId`, `workSessionId`) are verified to belong to the session user before linkage (including optional `projectId` on `DailyPlanItem` and quick capture); clearing a link (`null`) skips the ownership lookup.
- Dashboard data and server pages rely on the session check; client pages check HTTP 401 and redirect.
- No admin roles, teams, or sharing exist.

## Quick capture behavior (`POST /api/capture`)

Input schema in `src/lib/capture.ts`: `{ text: string (trimmed, 1–5000), kind: "WORK_NOTE" | "CONTENT_IDEA" | "TASK" | "LEARNING", projectId?: string (trimmed, non-empty) }`.

- If `projectId` is supplied, the route verifies ownership with `project.findFirst({ id, userId })` before creating anything; missing/unowned returns `404 { error: "Project not found" }`. The UI omits `projectId` for `CONTENT_IDEA`.
- `CONTENT_IDEA` → creates `ContentIdea` with `title = text.slice(0, 120)`, `source = text`, default `format: SHORT_VIDEO`, `status: IDEA`.
- `TASK` → uses the validated chosen project, or falls back to the user's most recently updated project; if none exists, returns `409 { error: "Create a project before capturing a task" }`. Otherwise creates `Task` with `title = text.slice(0, 180)`, `description = text`.
- `WORK_NOTE` → creates `WorkSession` with `summary = text.slice(0, 180)`, `details = text`, `category = "BUILD"`, and `projectId` when a validated project was chosen.
- `LEARNING` → creates `WorkSession` with `summary = text.slice(0, 180)`, `learnings = text`, `category = "LEARNING"`, and `projectId` when a validated project was chosen.
- Response shape differs from CRUD routes: `201 { id, type }` where `type` is `"content" | "task" | "work-session"`.

## UI architecture

- Dark-first Tailwind CSS v4 utility styling with shared dark palette (`#07090f` page, `#0d111a` surfaces, violet accents) and custom keyframes in `src/app/globals.css` (`animate-solo-fade/rise/dialog`, `solo-card` hover, reduced-motion support). System font stack; no external font dependency.
- `AppShell` (`src/components/app-shell.tsx`) wraps every authenticated page:
  - fixed desktop sidebar (scrollable) with brand, focus-timer trigger, nav (including `/plan` and `/review`), quick capture, daily-loop note, profile menu;
  - mobile top bar with focus-timer compact trigger, quick capture, profile menu; 7-item bottom navigation (Home, Plan, Projects, Tasks, Journal, Studio, Review) and floating quick-capture button;
  - global quick-capture modal with capture-type cards (`WORK_NOTE`, `CONTENT_IDEA`, `TASK`, `LEARNING`), project picker (hidden for content ideas; defaults to valid last-used project from `soloos:last-project-id`, remembers choice on success; tasks require a project and link to `/projects` when none exists), character count, `⌘/Ctrl + Enter` submit, Escape/overlay close, context-specific landing toast, and error/success states; keyboard shortcut `C` opens it when not typing. It uses its own focus/escape handling rather than the shared `Modal`;
  - `useFocusTimer` hook + `FocusTimerTrigger` + `FocusTimerDialog` (`src/components/focus-timer.tsx`): timer state in `soloos:focus-timer:v1` localStorage, 25/50/90-minute presets, wall-clock reconciliation, pause/resume/stop/discard, prefilled session form (duration from elapsed focus, optional project) posted to `/api/sessions`, then optional linked content idea posted to `/api/content`; dialog uses shared `Modal` with `focusKey`; timer and drafts persist across pages/refreshes on the same browser/device (best-effort, not account-synced);
  - profile data passed from server page or resolved via client `useSession()`;
  - optional `onCaptured` callback plus `router.refresh()` after successful capture or focus log; success toast via shared `Toast`/`useToast`.
- Shared `Modal` (`src/components/modal.tsx`) provides a focus-trapped dialog (`role="dialog"`, `aria-modal`, `aria-labelledby`, optional `aria-describedby`), initial focus on `[data-autofocus]` or first focusable element, Tab cycling, Escape/overlay close, focus restoration, and optional `focusKey` to refocus the new view's `[data-autofocus]`/first control when an internal view swap drops focus. `ConfirmDialog` (`src/components/confirm-dialog.tsx`) builds a delete confirmation with pending state and inline error (`role="alert"`), preventing background close while pending. `Toast` (`src/components/toast.tsx`) renders `role="status"` success feedback and auto-dismisses via `useToast`.
- `Dashboard` (`src/components/dashboard.tsx`) is a server-compatible component (no client hooks). It renders the greeting/date header, compact `LocalWeatherCard`, accurate stat cards, today's summary with Weekly review link, onboarding `GettingStarted` checklist with completion state, today's plan panel (six areas + `needsProjectBlock` alert + safe link host chips), learning-in-motion panel, today's focus tasks, recent projects with task counts/kind/client, content pipeline preview, recent work sessions, and the daily-loop card. Panel actions navigate to feature pages.
- `AuthLayout` (`src/components/auth-layout.tsx`) provides a split-panel marketing/brand side and form area used by sign-in and sign-up pages.
- Feature pages:
  - `/plan`: daily plan + learning pipeline with previous/today/next date navigation using local date keys, all six life-area columns/sections visible together, plan-block add/edit/toggle/delete (optional project selector only for Personal/Freelance; Learning/Content/Reading/Writing swap it for the area-aware optional reference link input, e.g. article/book link for reading, rendered as a safe hostname chip; switching to a non-project area clears any project link), learning-item add/edit/status/delete (safe resource links, next action, notes), `needsProjectBlock` guardrail banner, plan/learning stats, and project pulse.
  - `/projects`: create with name/description/repoUrl/kind (Personal or Freelance)/optional clientName; card grid with task count, kind/client badge, active/archived badge, edit modal (all fields incl. kind/client/status/archive), kind filter, search (incl. clientName), delete confirmation.
  - `/tasks`: create with title/project/priority 1–5; three-column status board (To do / In progress / Done) with per-card status select, edit modal (title/description/status/priority/project), project filter, search, delete confirmation; transitions stamp/clear `completedAt` through the API.
  - `/journal`: create session with category (`BUILD`/`LEARNING`/`READING`/`WRITING`/`CONTENT`), summary/details/learnings/blockers/duration/project; timeline cards with category badges and all details; edit modal for all fields; "Turn into content idea" modal prefills title/format/angle/source and posts a linked `ContentIdea`; delete confirmation; client-side search + category/project filters over loaded sessions; journal form draft autosave in `soloos:journal-draft:v1` (includes category default `BUILD`) with restore banner and discard.
  - `/content`: create with title/format; stage counters, status filter pills, search; cards with status select, linked-session display, draft preview, publish date and safe external `publishedUrl` link; edit modal (title/format/status/source/angle/draft/platform/publishedUrl/workSessionId); delete confirmation; localStorage drafts for new form (`soloos:content-new-draft:v1`) and per-idea edit modal (`soloos:content-edit-draft:v1:<id>`), with restore/discard.
  - `/review`: server-rendered weekly review with metrics (incl. plan blocks done), open-loop counts/links (incl. today's open plan blocks/open learning), life-area plan progress + journal category counts, completed tasks, completed learning, published pieces with safe links, and work sessions with category badges/focus minutes.
- Draft/state helpers live in `src/lib/drafts.ts` and `src/lib/storage.ts` (safe localStorage access, JSON parse filtering known string fields), so malformed/tampered values are ignored rather than crashing forms.
- `ProfileMenu` (`src/components/profile-menu.tsx`) supports upward/downward placement, outside-click/Escape close, sign-out loading and error state.
- `LocalWeatherCard` computes local time from browser timezone, offers opt-in geolocation weather, handles loading/errors/permissions, and renders compact/full variants. It calls Open-Meteo and BigDataCloud directly from the browser (see `integrations.md`).

## Non-functional characteristics and limitations

- **Validation**: Zod on all write endpoints; max lengths enforced (`title` 1–180 on plan/learning, `notes` ≤10000, `nextAction` ≤500, URL fields ≤500/http(s)). List query pagination is parsed defensively with fallbacks; `GET /api/plan` validates date keys/status strictly and rejects invalid/conflicting filters (`400`); plan `resourceUrl` is optional/nullable http/https ≤500 chars. Local date keys are validated against real calendar dates. Study guardrail (`needsProjectBlock`) is advisory UI only.
- **Error handling**: CRUD routes log unexpected errors and return a generic 500 through `withRouteErrorHandling`; no structured logging, tracing, or observability.
- **Transactions**: None used; operations are single-statements apart from ownership-check-then-mutate sequences (small TOCTOU window, low risk in current app).
- **Pagination**: API list endpoints support `limit`/`offset` with default 100/max 200 and return `meta`; UI has no pagination controls and client search/filter operates on the loaded first page (100 records). `/plan` requests plan blocks for the selected date (`?date=`) and loads the first 100 learning/projects/sessions. Dashboard preview lists use fixed `take` and counts are exact.
- **Security**: CSRF/session protections delegated to Better Auth; no rate limiting, audit log, middleware, or CSP configured. Env vars are validated at Node startup; `.env.example` placeholder secret satisfies length but must be replaced.
- **Performance**: Prisma singleton prevents dev connection exhaustion; no query caching strategy beyond `force-dynamic` dashboard/review.
- **Client persistence**: focus timer, last-used project, and form drafts are device-local localStorage only (best-effort; storage failures are ignored). Nothing is encrypted/synced; weekly review and dashboard use server local time boundaries, and daily plan keys are `YYYY-MM-DD` local date strings (including plan items inside the weekly review range).
- **Extensibility**: Route handlers contain validation, transition logic, and persistence directly, with pure helpers in `src/lib` (incl. `areas.ts` and `plan.ts`); planned integrations would require new models/services not yet present. There is no `DailyReview` model; completion/publish timestamps plus date-keyed plan items drive daily/weekly counts and breakdowns, with legacy rows backfilled from `updatedAt`. Daily plan has no calendar/drag-and-drop/recurring/carry-over features, and learning items are not structurally linked to plan blocks; plan-block links store raw URLs displayed by hostname without fetching title/preview metadata.
