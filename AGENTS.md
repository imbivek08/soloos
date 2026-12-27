# AGENTS.md — SoloOS

## Project summary

SoloOS is a Next.js 15 App Router web workspace for solo builders: projects, tasks, development journal (work sessions), quick capture, a focus timer, weekly review, a manual content pipeline (ideas → drafts → published), and a life-areas daily plan with a learning pipeline. It is a small monolith using server-rendered dashboard/review data and JSON Route Handlers. The "Daily Driver" milestone (full editing flows, journal→content conversion, accurate dashboard summary, foundation hardening), the "Focus & Flow" milestone (device-local focus timer → prefilled work session → optional linked content idea, project-aware quick capture, journal search/filter + local draft autosave, weekly `/review` page with accurate `Task.completedAt` / `ContentIdea.publishedAt` timestamps and optional `publishedUrl`), and the "Life Areas & Daily Plan" milestone (personal/freelance project kinds + client names, journal categories, date-keyed daily plan blocks, learning pipeline with a study-without-project guardrail, and dashboard/review integration) are implemented. Notion, GitHub, AI generation, publishing adapters, and CLI integrations are planned/design-only and are **not implemented**.

## Technology stack

- TypeScript (strict), Next.js 15.5 App Router, React 19
- Tailwind CSS v4, `lucide-react`
- Prisma 6 + PostgreSQL (migrations in `prisma/migrations`; seed at `prisma/seed.mjs`)
- Better Auth 1.7 (email/password, Prisma adapter) at `/api/auth/[...all]`
- Zod for request validation
- Vitest 5 (node env, tests colocated as `*.test.ts`)
- npm; GitHub Actions CI (Node 22) + Vercel deploy workflow

## Important locations

- `src/app/page.tsx` — server-rendered, auth-gated dashboard (Prisma lists + accurate count queries/today summary using `completedAt`, today's `DailyPlanItem`s via `localDateKey()`, open `LearningItem`s/count, project kind/clientName)
- `src/app/review/page.tsx` — server-rendered, auth-gated weekly review (Monday local midnight → now: sessions/minutes, completed tasks, published content, plan blocks done this week, completed learning, life-area breakdown + journal sessions by area, open loops)
- `src/app/plan/page.tsx` — client daily plan + learning pipeline screen (local-date navigation, plan block add/edit/toggle/delete: optional project selector for Personal/Freelance areas, area-aware reference-link input in its place for Learning/Content/Reading/Writing, learning add/edit/status/delete, study-without-project guardrail, plan/learning stats, project pulse)
- `src/app/{projects,tasks,journal,content}/page.tsx` — client CRUD screens with edit modals, search/filter, confirm dialog, toasts; projects capture `kind`+`clientName`; journal captures `category`; journal/content forms autosave device-local drafts; content shows `publishedUrl`/`publishedAt`
- `src/app/sign-in/page.tsx`, `src/app/sign-up/page.tsx` — auth UI
- `src/app/api/**/route.ts` — route handlers (capture, projects, tasks, sessions, content, plan, learning, auth), all CRUD routes wrapped in `withRouteErrorHandling`
- `src/components/` — `app-shell.tsx` (nav incl. `/review` + `/plan` + focus timer trigger/dialog + global project-aware quick capture + profile + toast; 7-item mobile bottom nav), `focus-timer.tsx` (focus timer hook/dialog), `dashboard.tsx` (server dashboard + onboarding checklist + review CTA + today's plan/learning panels + guardrail), `modal.tsx` (shared focus-trapped dialog with optional `focusKey` for internal view swaps), `confirm-dialog.tsx`, `toast.tsx`, `auth-layout.tsx`, `local-weather-card.tsx`, `profile-menu.tsx`
- `src/lib/` — `prisma.ts` singleton, `auth.ts`/`auth-client.ts`/`auth-server.ts` (`requireSession`), `capture.ts` schema (optional `projectId`), `api.ts` (`jsonError`, `withRouteErrorHandling`, `parsePagination`), `env.ts` (Zod env validation), `focus-timer.ts`, `storage.ts`, `drafts.ts`, `review.ts`, `areas.ts` (project kind/journal category/plan area/learning status enums, metadata, type guards), `plan.ts` (local date-key helpers + `needsProjectBlock` guardrail), `transitions.ts` (`resolveCompletedAt`/`resolvePublishedAt`/`resolvePlanCompletedAt`/`resolveLearningCompletedAt` via shared completion-timestamp rule), `url.ts` (`isHttpUrl`/`safeHttpUrl`/`urlHostLabel`)
- `src/instrumentation.ts` — Node startup env validation (skips edge runtime and `phase-production-build`; logs and exits on invalid env)
- `prisma/schema.prisma` — models `User`, `Session`, `Account`, `Verification`, `Project` (+`kind`, `clientName`), `Task` (+`completedAt`), `WorkSession` (+`category`), `DailyPlanItem` (date-keyed, `PlanStatus`, `completedAt`, optional project and `resourceUrl`), `LearningItem` (`LearningStatus`, `completedAt`, optional notes/resourceUrl/nextAction), `ContentIdea` (+`publishedUrl`, `publishedAt`)
- `prisma/seed.mjs` — idempotent demo user/workspace seed (invoked via `npm run db:seed`; 2 projects incl. personal + freelance with client, 5 tasks, 1 work session, 3 content ideas with 1 published/timestamped, 6 today plan blocks across all six areas (reading block has an article link), 4 learning items with 1 completed)
- `prisma/migrations/` — initial schema, `20261226000000_focus_and_flow` fields, `20261226000001_backfill_content_timestamps` for pre-existing done/published rows, `20261226053010_life_areas_and_plan` for project kind/clientName, journal category, daily plan and learning tables, `20261227021422_plan_item_resource_url` for optional plan-block `resourceUrl`
- `.env.example` — `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (seed overrides `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, `SEED_USER_NAME`)
- `.github/workflows/ci.yml` (explicit `db:generate`), `.github/workflows/deploy.yml` (gated on CI success, runs `db:deploy`)
- `docs/` contains `PRODUCT.md`, `ROADMAP.md`, `INTEGRATIONS.md`, `architecture/` (overview, system design, directory structure, data flow, integrations), `development/` (setup, testing, conventions), and `planning/next-features.md` (Life Areas & Daily Plan + Focus & Flow + Daily Driver status and future planning checklist).

## Architecture documentation

- `docs/architecture/overview.md` — purpose, stack, components, deployment, gaps
- `docs/architecture/system-design.md` — data model, request lifecycle, authorization, capture logic, UI architecture
- `docs/architecture/directory-structure.md` — full file layout
- `docs/architecture/data-flow.md` — auth, dashboard, capture, CRUD, persistence flows
- `docs/architecture/integrations.md` — implemented (Better Auth, weather) vs planned (Notion/GitHub/AI)
- `docs/planning/next-features.md` — Life Areas & Daily Plan, Focus & Flow, and Daily Driver status, next milestones, delivery/planning checklist
- Existing product docs to preserve: `docs/PRODUCT.md`, `docs/ROADMAP.md`, `docs/INTEGRATIONS.md`

## Development commands

```bash
npm install              # or npm ci
npm run db:generate      # prisma generate
npm run db:migrate       # prisma migrate dev
npm run db:deploy        # prisma migrate deploy
npm run db:seed          # prisma db seed (demo user + sample workspace)
npm run dev              # Next.js dev server on :3000
npm run build
npm run start
npm run typecheck        # tsc --noEmit
npm run lint             # eslint, zero warnings allowed
```

## Testing commands

```bash
npm run test             # vitest run
npx vitest               # watch mode
npm run typecheck
npm run lint
npm run build            # all four are enforced in CI
```

Current baseline (verified locally): typecheck, lint, build, and **26 test files / 225 tests** pass (life-areas helper tests cover local date-key validation/shifting/local conversion and `needsProjectBlock`, area guards including `isProjectPlanArea`, and plan/learning/generic completion timestamp rules; route tests cover plan and learning CRUD, project `kind`/`clientName`, journal `category`, and capture category defaults). Coverage includes capture/domain libs, env validation, API helpers, instrumentation, auth config + route mounting, and route tests for every resource (401/400/404/200/201 plus wrapper 500 tests). Seed syntax and `prisma validate` pass; all five migrations and `npm run db:seed` were verified against local PostgreSQL (dev DB and a fresh temporary DB, including idempotent re-seed); live pages/endpoints were smoke-tested with curl. `next start` was manually verified to exit with code `1` when required env vars are missing and to start with valid env values. GitHub Actions workflows have not been run on GitHub.

## Project conventions

- All non-auth API routes: `requireSession()` → 401; Zod `safeParse` → 400 with `{ error, details? }`; ownership check via `userId` → 404; Prisma via `@/lib/prisma` singleton.
- Wrap CRUD handlers with `withRouteErrorHandling` and return errors through `jsonError` from `@/lib/api`; unexpected errors log to the server and return `500 { error: "Internal server error" }`. `/api/capture` has its own `try/catch` and custom 500 message.
- List endpoints use `parsePagination` (`limit` default 100, max 200; `offset` default 0) and return `{ data, meta: { limit, offset } }`. Success shape `{ data: ... }` (create 201); deletes `{ data: { id } }`; `/api/capture` returns `{ id, type }` without `meta`.
- Timestamp transitions: `Task.completedAt` is stamped when entering `DONE`, cleared when leaving `DONE`, and untouched when status is omitted; `ContentIdea.publishedAt` follows the same rule for `PUBLISHED`; `DailyPlanItem.completedAt` follows it for `DONE`; `LearningItem.completedAt` follows it for `COMPLETED`. Use `resolveCompletedAt`/`resolvePublishedAt`/`resolvePlanCompletedAt`/`resolveLearningCompletedAt` from `src/lib/transitions.ts`. `publishedUrl`, learning `resourceUrl`, and plan-block `resourceUrl` are optional/nullable, max 500 chars, and must be http/https (`isHttpUrl`); learning `notes` max 10000 and `nextAction` max 500.
- Life areas and categories: shared enums/metadata/type guards live in `src/lib/areas.ts` (`ProjectKind`, `JournalCategory`, `PlanArea`, `LearningStatus`, plus `isProjectPlanArea`); keep route Zod enums in sync with Prisma enums and use guards for client parsing.
- Daily plan keys use local calendar dates as `YYYY-MM-DD` strings (`localDateKey`/`isValidDateKey`/`shiftDateKey`/`dateKeyToLocalDate`/`formatDateKey` in `src/lib/plan.ts`); validate date keys strictly (reject impossible dates such as `2026-02-31`). `GET /api/plan` supports `date`, `before`, and `status`, rejects `date`+`before` together or invalid values with 400, orders `date asc, createdAt asc`, includes `project { id, name, kind }`, and paginates. `POST /api/plan`/`PATCH /api/plan/[planItemId]` validate optional owned project links (unowned/missing → 404) and optional http/https `resourceUrl` (nullable on PATCH to clear); `/plan` shows the project selector only for Personal/Freelance (`isProjectPlanArea`) and swaps in an area-aware reference-link field for Learning/Content/Reading/Writing (labels/placeholders from `PLAN_AREA_META[area]`, e.g. **Article or book link** for reading), clearing project links when switching to a non-project area, and renders stored links as safe host chips on `/plan` and the dashboard.
- Study guardrail: `needsProjectBlock(areas)` returns true when a day includes `LEARNING` without `PERSONAL` or `FREELANCE`; `/plan` and the dashboard show a reminder banner (do not block saving). All six areas (`PERSONAL`, `FREELANCE`, `LEARNING`, `CONTENT`, `READING`, `WRITING`) must remain visible together on `/plan`.
- Always derive user identity from the session and scope queries by `session.user.id`; verify ownership of linked `projectId`/`workSessionId` (and optional capture `projectId`; unowned/missing → 404) before writes. Capture `LEARNING` sets `WorkSession.category = "LEARNING"`; other session captures default to `BUILD`.
- Next.js 15 dynamic route `params` are Promises and must be awaited.
- Client components need `"use client"`; never import Prisma/auth server modules into them. Client pages redirect to `/sign-in` on 401.
- Device-local persistence (focus timer, last-used project, form drafts) uses best-effort helpers in `src/lib/storage.ts`/`src/lib/drafts.ts` with versioned localStorage keys; never store secrets or treat them as account-synced data.
- Weekly review uses server local time: week starts Monday 00:00 local (`getWeekStart` in `src/lib/review.ts`), matching dashboard local-midnight boundaries; plan blocks in the review are filtered by local date keys from `localDateKey(weekStart)` through `localDateKey(now)`.
- Keep route Zod schemas in sync with `prisma/schema.prisma` enums/fields; do not edit applied migration SQL.
- Match existing Tailwind dark styling and `lucide-react` icons; animations/reduced-motion live in `src/app/globals.css`.
- Wrap authenticated pages in `AppShell` (pass `onCaptured` for client-side data reload); wrap auth screens in `AuthLayout`. Shared quick capture lives in `AppShell`—do not duplicate capture modals per page.
- Use shared `Modal` (focus trap, `[data-autofocus]`, Escape/overlay close, focus restore, optional `focusKey` refocus when swapping internal views), `ConfirmDialog` (not `confirm()`), and `Toast`/`useToast` for success feedback. The focus timer dialog uses shared `Modal`; the quick-capture dialog still has its own overlay/autofocus/Escape handling.
- Env vars are validated in `src/instrumentation.ts` through `getEnv()` from `src/lib/env.ts` on Node server start (skipped during build/edge). Keep validation lazy or build-phase-safe so `next build` succeeds without env vars.
- Builds succeed without env vars, but Better Auth logs default-secret/base-URL warnings during build; configure env vars for real deployments. Invalid/missing env at server startup logs the aggregated error and exits with code 1.
- `prisma/seed.mjs` is idempotent for a given user: if a project named `SoloOS` exists it skips sample records (so an existing demo workspace does not gain the new sample plan/learning rows on re-seed); credential account password is hashed with `better-auth/crypto`. Prisma 6 prints a deprecation warning for the `package.json#prisma` seed config (future Prisma 7 will need `prisma.config.ts`).
- Backfill migration `20261226000001_backfill_content_timestamps` sets `completedAt`/`publishedAt` from `updatedAt` for existing DONE/PUBLISHED rows before the new fields existed. `20261226053010_life_areas_and_plan` adds new enums/columns with defaults (`Project.kind = PERSONAL`, `WorkSession.category = BUILD`) and new `DailyPlanItem`/`LearningItem` tables; `20261227021422_plan_item_resource_url` adds optional `DailyPlanItem.resourceUrl`.
- Commits use conventional prefixes (`feat:`, `fix:`, `test:`, `ci:`, `chore:`).

## Operational warnings

- Never commit `.env*` (except `.env.example`), secrets, `.next/`, or `*.tsbuildinfo`.
- `BETTER_AUTH_SECRET` in `.env.example` is a placeholder—replace in real environments. `.env.example`'s placeholder currently satisfies the 32-char length check, but is not secure.
- CI/deploy workflows do not provision PostgreSQL. Tests mock Prisma/auth; `next build` runs without env vars. Deploy runs `npm run db:deploy` with the `DATABASE_URL` GitHub secret (the DB user needs migration privileges), but production Vercel env vars (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`) and Vercel secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) are external to the repo and not configured here. Deploy is gated on a successful CI `workflow_run` for a `main` push; workflows have not been executed on GitHub in this environment.
- Product guardrails: AI suggests, human approves; never auto-publish; Notion remains optional; no Notion/GitHub/AI/publishing/CLI code exists yet.
- Known gaps: no middleware/centralized auth, no rate limiting, no UI pagination controls (API accepts `limit`/`offset`, clients search/filter within the first 100 records), no component/E2E/browser-automation tests or coverage thresholds (live pages/endpoints were curl-smoke-tested only), no `DailyReview` model or future integration models, docs list future entities not in schema. Focus timer, drafts, and last-used project are device-local localStorage only (no cross-device/account sync); weekly review uses server local timezone and pre-existing done/published rows rely on `updatedAt` backfill. Daily plan has no calendar/drag-and-drop, recurring items, or automatic carry-over UI; learning items are not auto-linked to plan blocks (both are manual); plan-block links store raw URLs shown by hostname without fetching title/preview metadata; journal categories on captured sessions default to `BUILD` except `LEARNING` captures; `/plan` fetches plan blocks for the selected local date via `GET /api/plan?date=` and loads the first 100 learning items/projects/sessions; only `GET /api/plan` currently has query-filter validation (`date`/`before`/`status`, rejecting conflicts/invalid values).
- The quick-capture dialog in `AppShell` has its own overlay/autofocus/Escape handling rather than the shared focus-trapped `Modal`; the focus timer dialog uses shared `Modal` with `focusKey` across its timer/session/logged/idea views.
- Do not invent architecture or integrations; mark unknowns explicitly when updating docs.
