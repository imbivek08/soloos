# Planning the Next Feature Set

## Status: Life Areas & Daily Plan milestone implemented (2026-12-26)

The "Life Areas & Daily Plan" milestone is implemented on top of Daily Driver + Focus & Flow. It organizes solo work across six life areas (Personal, Freelance, Learning, Content, Reading, Writing), adds a date-keyed daily plan and a learning pipeline, and provides a gentle guardrail so study never crowds out project momentum. No Notion, GitHub, AI, publishing-adapter, or CLI work was started.

### Where SoloOS stands today (after Life Areas & Daily Plan)

| Entity / surface | Additions in this milestone | UI / API surfaces |
|---|---|---|
| Project | `kind` enum `PERSONAL`/`FREELANCE` (default `PERSONAL`) and optional `clientName`; create/edit trim and validate both | projects create/edit forms, kind filter, cards show kind badge + client, search includes clientName; `GET`/`POST /api/projects`, `PATCH /api/projects/:id` |
| WorkSession (journal) | `category` enum `BUILD`/`LEARNING`/`READING`/`WRITING`/`CONTENT` (default `BUILD`) | journal create/edit category select, category filter + search by category label, card badge; form draft saves category with `BUILD` default (unchanged default does not count as draft content); quick-capture `LEARNING` creates a `LEARNING`-category session, other captures default `BUILD` |
| DailyPlanItem (new) | `title` (1–180), optional `resourceUrl` (http/https, max 500; added in `20261227021422_plan_item_resource_url`), `area` enum six areas, `date` local `YYYY-MM-DD` calendar key, `status` `TODO`/`DONE`, nullable `completedAt` stamped entering `DONE`/cleared leaving, optional owned `projectId` (`SetNull` on project delete); indexes on `(userId, date)` and `(userId, status)` | `/plan` page: prev/today/next date navigation, all six areas, add/edit/toggle/delete blocks, optional project selector only for Personal/Freelance, area-aware optional reference link (e.g. **Article or book link** for reading, **Resource link** for learning, **Draft or brief link** for content, **Prompt or reference link** for writing) replacing the project selector for Learning/Content/Reading/Writing, safe clickable hostname chips on `/plan` and dashboard, plan progress + project pulse; `GET /api/plan` supports `date`/`before`/`status` (strict validation; rejects conflicts/invalid values with 400), pagination, includes project `{id,name,kind}` + `resourceUrl`, sorted date asc/createdAt asc; `POST /api/plan`; `PATCH`/`DELETE /api/plan/:planItemId` (nullable `resourceUrl` clear) |
| LearningItem (new) | `title` (1–180), optional `notes` (max 10000), `resourceUrl` (http/https, max 500), `nextAction` (max 500), `status` enum `PLANNED`/`LEARNING`/`PRACTICING`/`COMPLETED` (default `PLANNED`), nullable `completedAt` stamped entering `COMPLETED`/cleared leaving; index `(userId, status)` | `/plan` learning pipeline: add/edit/status/delete, safe resource links, next action, notes; `GET /api/learning` (status asc, updatedAt desc, pagination), `POST /api/learning`; `PATCH`/`DELETE /api/learning/:learningId` (nullable fields can be cleared) |
| Study guardrail | `needsProjectBlock(areas)` in `src/lib/plan.ts`: true when `LEARNING` is planned without `PERSONAL`/`FREELANCE` | reminder banner on `/plan` and dashboard; advisory only — never blocks saving |
| Dashboard | queries today's plan items via `localDateKey()` (full day, linked project kind) and up to 4 open learning items + open learning count | "Today's plan" panel with guardrail alert, "Learning in motion" panel, plan/learning pills in glance, project kind badges/client names |
| Weekly review | adds plan items for `weekStartKey..todayKey`, completed learning (`completedAt >= weekStart`), open plan-today/open-learning counts, six-area plan progress, journal session counts by category | `/review`: "Plan blocks done" metric, life-area progress panel, "Learning this week" panel, open-loop links, session category badges |
| Seed / tests | seed adds project kind/client + 6 today plan blocks covering all six areas (reading block has an article link) + 4 learning items (1 completed), keeps idempotent skip when `SoloOS` exists; migrations `20261226053010_life_areas_and_plan` + `20261227021422_plan_item_resource_url` | tests now **26 files / 225 tests**: plan date helpers + guardrail, area guards incl. `isProjectPlanArea`, plan/learning CRUD route suites incl. resource-link validation/clearing, URL/host labels, generic/plan/learning transition tests, extended project/journal/capture tests |

### Explicit non-goals / limitations

- No calendar view, drag-and-drop, recurring plan blocks, reminders, or automatic carry-over of unfinished blocks; learning items are not structurally linked to plan blocks (manual only).
- `/plan` is a client screen: it fetches plan blocks for the selected local date and loads the first 100 learning/projects/sessions with no pagination controls; no charts/trend analytics beyond the weekly review breakdown.
- Daily plan dates use local calendar date keys validated on the API; weekly review uses server local timezone; existing projects/sessions gain defaults (`PERSONAL`/`BUILD`) from the migration.
- Plan-block reference links are stored raw and shown as safe hostname chips; the app does not fetch page titles/previews or upload files.
- No Notion/GitHub/AI/publishing/CLI work; guardrail is advisory and never prevents saving or auto-publishes anything.
- Existing demo workspaces skip new sample rows on re-seed if a `SoloOS` project already exists.

## Previous milestone: Focus & Flow implemented (2026-12-26)

The proposed "Focus & Flow" productivity milestone is implemented on top of the Daily Driver baseline. It adds a device-local focus timer, project-aware quick capture, journal search/filter and local draft autosave, and a weekly review page backed by accurate completion/publish timestamps. No Notion, GitHub, AI, publishing-adapter, or CLI work was started.

### Where SoloOS stood after Focus & Flow

| Entity / surface | Additions in this milestone | UI surfaces |
|---|---|---|
| Task | optional `completedAt`; stamped when entering `DONE`, cleared when leaving `DONE`, untouched when status is omitted; migration backfills existing `DONE` rows from `updatedAt` | tasks board/edit/status select honor transitions; dashboard "done today" uses `completedAt >= startOfDay`; weekly review lists tasks completed this week |
| ContentIdea | optional `publishedAt` and `publishedUrl` (http/https, max 500); entering `PUBLISHED` stamps `publishedAt`, leaving clears it; backfill uses `updatedAt` for existing `PUBLISHED` rows | content edit modal exposes `publishedUrl` when published; cards show publish date/safe external link; weekly review lists published pieces this week |
| WorkSession | unchanged schema; focus timer logs prefilled sessions with duration/project | journal search/project filter and form draft autosave/restore/discard; `/review` shows week sessions and total focus minutes |
| Quick capture | schema accepts optional trimmed `projectId`; ownership validated (`404 Project not found`); tasks use chosen project or fall back to latest updated project; notes/learnings link chosen project; content ideas ignore/omit it | `AppShell` loads projects, defaults to last-used/recent project, remembers choice on success, hides picker for content ideas, blocks task capture without a project with link to `/projects`, shows context-specific landing toast |
| Focus timer | pure state helpers (`src/lib/focus-timer.ts`): wall-clock elapsed/remaining, pause/resume/stop/reset, target cap, clock-backward re-anchor, storage serialization/restore, duration formatting | sidebar/mobile triggers, shared `Modal` flow (timer → stop & log prefilled session → optional linked content idea); persisted in localStorage across pages/refreshes |
| Weekly review | server-rendered `/review` page, Monday 00:00 server local time → now, auth-gated; counts sessions/minutes, completed tasks, published content, open tasks/unpublished ideas | sidebar/mobile nav item and dashboard CTA; empty states and safe `publishedUrl` links |

Also added: shared `Modal` optional `focusKey` to refocus when a dialog swaps internal views; `src/lib/{storage,drafts,review,transitions,url}.ts` helpers; tests for new logic and updated route timestamp/capture behavior (**21 test files / 160 tests**). Migrations `20261226000000_focus_and_flow` and `20261226000001_backfill_content_timestamps` and the updated seed (2 projects, 5 tasks incl. completed timestamp, 1 work session, 3 content ideas incl. 1 published with URL/timestamp) were verified against local PostgreSQL (including a fresh temporary database and idempotent re-seed); pages/APIs were smoke-tested with curl.

### Explicit non-goals / limitations

- No server-side search/pagination or UI pagination controls; journal/content search and filters still inspect the first 100 loaded records.
- Drafts, focus timer state, and last-used project are device-local localStorage only (no account sync, cross-device sync, or encryption); malformed storage is ignored.
- Weekly review uses server local time boundaries (same as dashboard today summary) and no `DailyReview`/analytics model; pre-existing done/published rows rely on `updatedAt` backfill.
- No component/E2E/browser-automation test suite, no rate limiting/middleware, no rich-text editor or calendar/drag-and-drop features, no Notion/GitHub/AI/publishing integrations.

## Previous milestone: Daily Driver implemented (2026-12-25)

The "Daily Driver" milestone (complete Phase 1) had been implemented previously. A solo builder could already run the Build → Capture → Create → Publish loop in SoloOS with full editing, journal-to-content conversion, accurate dashboard counters, onboarding/search/filter polish, and foundation hardening. No schema changes were required for that milestone (the timestamp fields above were added later in Focus & Flow).

### Implemented scope

#### 1. Complete editing flows — done

- **Projects:** edit name/description/repo URL; archive/reactivate via existing `PATCH /api/projects/:id`; archived state is shown as a distinct badge.
- **Tasks:** edit title, description, project, priority (1–5), and status; per-card status update; create exposes priorities 1–5.
- **Journal:** edit summary/details/learnings/blockers/duration/project; full fields remain visible on timeline cards.
- **Content:** edit modal covers source, angle, draft, platform, format, status, and linked work session; cards show linked session and draft preview.
- **Acceptance status:** every `PATCH` route has a UI entry point with inline success/error feedback; changes persist via API reload; ownership errors are surfaced; shared `Modal` traps focus, honors `[data-autofocus]`, closes on Escape/overlay, and restores focus; route tests cover validation, 401, 404 ownership, and success paths for all resources.

#### 2. Connect the journal to content — done

- From a work session, "Idea" opens a prefilled content form (title = session summary, format, optional angle) that creates a content idea with `workSessionId` set and `source` from session details/summary.
- Content cards display the linked session (`From: <summary>`); edit modal shows and can change/clear the linked session.
- `POST /api/content` and `PATCH /api/content/:id` verify ownership of `workSessionId` before linking; deleting a session leaves the content idea with `workSessionId = null` (Prisma `SetNull`).

#### 3. Dashboard as a real "daily driver" — done

- Replaced truncated-list-derived counts with 8 accurate Prisma `count()` queries, run in parallel with the four limited preview lists.
- "Today at a glance" shows sessions started today, tasks marked `DONE` today, and content ideas added today. Boundaries use server local midnight (`new Date()` + `setHours(0,0,0,0)`). Original approximation used `updatedAt >= startOfDay`; Focus & Flow replaced that with `completedAt >= startOfDay` (backfilled from `updatedAt` for pre-existing done tasks).
- Today's focus shows up to 6 open tasks; projects, pipeline, and recent work remain compact previews.
- Onboarding checklist (`GettingStarted`) shows progress (completed steps checked) and remains visible until project → session → idea steps are all complete.
- Kept `DailyReview` model out of scope until the manual daily summary workflow is validated.

#### 4. Foundation hardening — done (remaining hardening noted below)

- `src/lib/env.ts` validates `DATABASE_URL` (postgres/postgresql), `BETTER_AUTH_SECRET` (min 32 chars), and `BETTER_AUTH_URL` (valid URL). `src/instrumentation.ts` runs validation at Node server startup, logs aggregated issues, and exits with code 1; validation is skipped in edge runtime and during `phase-production-build` so builds work without secrets.
- All CRUD routes use `withRouteErrorHandling` + `jsonError` (`src/lib/api.ts`): unexpected errors are logged and return `500 { error: "Internal server error" }`.
- List endpoints parse `?limit=` (default 100, max 200) and `?offset=` (default 0), returning `meta`.
- Route tests added for projects, project update/delete, tasks, task update/delete, sessions, session update/delete, content, content update/delete, plus capture, auth config, auth route mounting, env, API helpers, and instrumentation. Auth config test verifies Better Auth wiring.
- Seed script `prisma/seed.mjs` (`npm run db:seed`) creates a demo user/credential account and sample workspace idempotently (skips samples if the `SoloOS` project exists).
- CI runs explicit `npm run db:generate` plus typecheck/lint/test/build. Deploy workflow is gated on CI success on `main`, runs `npm run db:deploy` with `DATABASE_URL`, then deploys via Vercel.
- **Remaining:** workflows were not executed on GitHub; no component/E2E tests or coverage thresholds; no rate limiting or centralized auth middleware; UI has no pagination controls yet and client-side search/filter sees only the first 100 loaded records; auth route test only checks that Better Auth handlers are mounted. (Migrations/seed were later verified against local PostgreSQL in Focus & Flow.)

#### 5. Onboarding and usability wins — done (remaining polish noted below)

- Empty/partial workspace onboarding checklist on the dashboard; explicit empty-state copy and CTAs on feature pages.
- Client-side search on projects (name/description/repoUrl), tasks (title/description/project, plus project filter), and content (title/source/angle/draft/platform/linked session, plus stage filter). Journal search/filter and draft autosave were added in Focus & Flow.
- Shared `ConfirmDialog` replaces browser `confirm()` on all delete actions; shared `Toast`/`useToast` gives consistent success feedback (including quick capture).
- Shared `Modal` provides focus trap, focus restore, `data-autofocus`, Escape/overlay close, and `aria-describedby` (Focus & Flow later added optional `focusKey` for dialogs with internal views); cards/buttons include labels and invalid form/API responses use `role="alert"`.
- Responsive layout, contrast, and reduced-motion CSS are in place; manual browser QA at mobile/desktop sizes was not performed in this environment, and the `AppShell` quick-capture modal does not use the shared focus-trapped `Modal`.

### Delivery slices

| Slice | Contents | Status |
|---|---|---|
| 0 | Env validation + route error handling + missing route tests | Done |
| 1 | Project/task/session edit UI (reuse existing routes) | Done |
| 2 | Content detail/edit + journal→idea conversion | Done |
| 3 | Accurate dashboard counters + daily focus/review summary | Done |
| 4 | Seed data + onboarding checklist + search/filter | Done (live seed verified later against local PostgreSQL) |
| 5 | CI/deploy hardening (migrations, envs, deploy gating) | Done (not executed on GitHub here) |

## Next steps after Life Areas & Daily Plan

1. **Operational validation:** run migrations (`db:deploy`, including `20261226053010_life_areas_and_plan` and `20261227021422_plan_item_resource_url`) and seed against staging PostgreSQL, add Vercel env vars, and manually verify deploy/migration flow on GitHub Actions (plus mobile/desktop accessibility QA for the 7-item mobile nav and `/plan`).
2. **Polish before integrations if needed:** UI pagination or server-side search/filter, component/DOM tests, E2E smoke tests, rate limiting, account-synced drafts/timer state, daily-plan calendar/carry-over/reminders, and richer life-area weekly/trend analytics.
3. **Phase 2 — Integrations (Notion/GitHub):** add `IntegrationConnection`/sync-audit models, encrypted token storage, and a user-triggered one-way import/export slice first; defer two-way sync until conflict policy, external IDs, and idempotent webhook handling are designed. `Project.repoUrl` is still only a stored URL.
4. **Phase 3 — AI workflow:** provider adapter interface; pass only user-selected sessions; structured drafts with source links; human approval queue. Never auto-publish; keep approval and publishing separate.
5. **Phase 4 — Builder CLI:** `solo capture`, `solo today`, `solo log`; requires secure device auth/token management first.
6. **Phase 5 — Distribution/analytics:** calendar, export/publish adapters, performance import, deeper progress analytics (manual weekly `/review` shipped in Focus & Flow).

## Decisions to confirm before committing to the next milestone

1. **Primary job for the next 2–3 weeks:** verify deployment/staging and polish the daily loop, or start Notion/GitHub integration? Recommendation: do the operational validation first so the source data and deployment are trustworthy before syncing it.
2. **Deployment target and database:** Vercel + managed Postgres (Neon/Supabase/Vercel Postgres)? The deploy workflow exists, but the production provider/environment and migration privileges are not documented in-repo.
3. **Single-user vs collaboration:** current authorization is strictly per-user; deciding this early prevents rework in schema and API scoping.
4. **AI provider and privacy constraints:** which provider(s), and what data is allowed to leave the workspace?
5. **Priority scale and content model:** keep task priorities 1–5 (now exposed end-to-end), and keep drafts in `ContentIdea.draft` or introduce a revisions model? Published metadata currently lives in `ContentIdea.publishedAt`/`publishedUrl`.
6. **Pagination/search scale:** is client-side search within the first 100 records sufficient for near-term usage, or should server-side query params/UI pagination be prioritized?

## How to plan each upcoming feature set

Use this lightweight loop so planning stays grounded in the product:

1. **Start from the core loop and a real user moment.** Pick one moment (e.g. "I just finished a session and want to draft a post" or "I'm opening the app in the morning"). Avoid feature lists detached from a moment.
2. **Choose one milestone theme and 3–5 outcomes.** Cap scope; put everything else in "Later". A milestone should be explainable in one sentence.
3. **Audit what already exists before adding schema.** Check routes, Zod schemas, and Prisma fields (as the table above shows). Prefer completing half-built flows over parallel new concepts.
4. **Write a one-page spec per feature** using: user problem, happy path, edge/error cases, data/API changes, UI surfaces, acceptance criteria, tests, explicit non-goals.
5. **Slice vertically.** Each slice should deliver a visible outcome across UI + API + tests and be deployable alone. Avoid "all backend then all frontend".
6. **Define Done up front:** typecheck, lint, tests, build pass; ownership checks covered; mobile and keyboard behavior verified; docs updated; no secrets committed.
7. **Sequence by risk:** manual/data correctness first, integration plumbing second, automation/AI last. For integrations, prove one read-only/user-triggered slice before any two-way sync.
8. **Review after each slice** with product metrics from `docs/PRODUCT.md`: time from session to first draft, captured sessions that become content, weekly shipped outcomes, weekly published pieces.

### Definition of Ready (before starting a feature)

- One-sentence user outcome and the product principle it supports.
- Explicit scope and non-goals.
- Schema/API impact identified (including migration need and ownership rules).
- UI entry points and empty/loading/error states sketched.
- Acceptance criteria and test plan.
- Dependencies and rollout/deploy implications known.

### Definition of Done

- Acceptance criteria met; edge cases handled (validation, 401/404, empty state).
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` pass.
- Tests added/updated for behavior changes (at minimum route validation/authorization for new endpoints).
- Architecture/development docs updated when structure or contracts change.
- No automatic publishing or AI action without human approval; no secrets committed.

## Practical planning cadence

- Keep a short `Now / Next / Later` list rather than a long backlog.
- Plan one milestone at a time; refine only the next slice in detail.
- At the end of each slice, demo the user outcome, check the metrics, and reorder the remaining list based on what you learned.
