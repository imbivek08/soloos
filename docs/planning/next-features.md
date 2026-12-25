# Planning the Next Feature Set

## Status: Daily Driver milestone implemented (2026-12-25)

The recommended "Daily Driver" milestone (complete Phase 1) has been implemented. A solo builder can now run the Build → Capture → Create → Publish loop in SoloOS with full editing, journal-to-content conversion, accurate dashboard counters, onboarding/search/filter polish, and foundation hardening. No schema changes were required.

### Where SoloOS stands today

| Entity | API supports | UI exposes |
|---|---|---|
| Project | name, description, repoUrl, status (`ACTIVE`/`ARCHIVED`), create/read/update/delete, list `_count` of tasks/sessions, pagination | create; edit modal for all fields incl. archive/reactivate; search; delete confirmation modal |
| Task | title, description, status, priority 1–5, projectId, create/read/update/delete, status filter, pagination | create with project + priorities 1–5; status board with per-card status select; edit modal for all fields; project filter; search; delete confirmation |
| WorkSession | summary, details, learnings, blockers, durationMin, projectId, startedAt, create/read/update/delete, pagination | create with all editable inputs; edit modal for all fields; timeline cards; "turn into content idea" modal; delete confirmation |
| ContentIdea | title, source, angle, format, status, draft, platform, workSessionId, create/read/update/delete (list includes linked session id/summary), pagination | create title/format; edit modal for all fields incl. linked session; linked-session display ("From: …"); status filter pills; search; per-card status select; delete confirmation |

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
- "Today at a glance" shows sessions started today, tasks marked `DONE` today (`updatedAt >= startOfDay`, a daily approximation), and content ideas added today (`createdAt >= startOfDay`). Boundaries use server local midnight (`new Date()` + `setHours(0,0,0,0)`).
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
- **Remaining:** migrations/seed were validated statically but not run against a live PostgreSQL database in this environment (startup env validation was manually verified: missing env exits with code 1, valid env starts); workflows were not executed on GitHub; no component/E2E tests or coverage thresholds; no rate limiting or centralized auth middleware; UI has no pagination controls yet and client-side search/filter sees only the first 100 loaded records; auth route test only checks that Better Auth handlers are mounted.

#### 5. Onboarding and usability wins — done (remaining polish noted below)

- Empty/partial workspace onboarding checklist on the dashboard; explicit empty-state copy and CTAs on feature pages.
- Client-side search on projects (name/description/repoUrl), tasks (title/description/project, plus project filter), and content (title/source/angle/draft/platform/linked session, plus stage filter); journal timeline has no search yet.
- Shared `ConfirmDialog` replaces browser `confirm()` on all delete actions; shared `Toast`/`useToast` gives consistent success feedback (including quick capture).
- Shared `Modal` provides focus trap, focus restore, `data-autofocus`, Escape/overlay close, and `aria-describedby`; cards/buttons include labels and invalid form/API responses use `role="alert"`.
- Responsive layout, contrast, and reduced-motion CSS are in place; manual browser QA at mobile/desktop sizes was not performed in this environment, and the `AppShell` quick-capture modal does not use the shared focus-trapped `Modal`.

### Delivery slices

| Slice | Contents | Status |
|---|---|---|
| 0 | Env validation + route error handling + missing route tests | Done |
| 1 | Project/task/session edit UI (reuse existing routes) | Done |
| 2 | Content detail/edit + journal→idea conversion | Done |
| 3 | Accurate dashboard counters + daily focus/review summary | Done |
| 4 | Seed data + onboarding checklist + search/filter | Done (seed not live-run here) |
| 5 | CI/deploy hardening (migrations, envs, deploy gating) | Done (not executed on GitHub here) |

## Next steps after the Daily Driver milestone

1. **Operational validation:** run migrations and seed against a staging PostgreSQL database, add Vercel env vars, and manually verify deploy/migration flow on GitHub Actions (plus mobile/desktop accessibility QA).
2. **Polish before integrations if needed:** UI pagination or server-side search/filter, component/DOM tests, E2E smoke tests, rate limiting, and centralized route protection if requirements grow.
3. **Phase 2 — Integrations (Notion/GitHub):** add `IntegrationConnection`/sync-audit models, encrypted token storage, and a user-triggered one-way import/export slice first; defer two-way sync until conflict policy, external IDs, and idempotent webhook handling are designed. `Project.repoUrl` is still only a stored URL.
4. **Phase 3 — AI workflow:** provider adapter interface; pass only user-selected sessions; structured drafts with source links; human approval queue. Never auto-publish; keep approval and publishing separate.
5. **Phase 4 — Builder CLI:** `solo capture`, `solo today`, `solo log`; requires secure device auth/token management first.
6. **Phase 5 — Distribution/analytics:** calendar, export/publish adapters, performance import, weekly review.

## Decisions to confirm before committing to the next milestone

1. **Primary job for the next 2–3 weeks:** verify deployment/staging and polish the daily loop, or start Notion/GitHub integration? Recommendation: do the operational validation first so the source data and deployment are trustworthy before syncing it.
2. **Deployment target and database:** Vercel + managed Postgres (Neon/Supabase/Vercel Postgres)? The deploy workflow exists, but the production provider/environment and migration privileges are not documented in-repo.
3. **Single-user vs collaboration:** current authorization is strictly per-user; deciding this early prevents rework in schema and API scoping.
4. **AI provider and privacy constraints:** which provider(s), and what data is allowed to leave the workspace?
5. **Priority scale and content model:** keep task priorities 1–5 (now exposed end-to-end), and keep drafts in `ContentIdea.draft` or introduce a revisions model?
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
