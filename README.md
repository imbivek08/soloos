# SoloOS

A workspace for solo builders: **Build → Capture → Create → Publish**.

This v0.1 implementation is a small, local-first workspace: a server-rendered dashboard, projects, tasks, a development journal (work sessions), quick capture, a daily plan, a learning pipeline, and a manual content pipeline (ideas → drafts → published). The **Daily Driver**, **Focus & Flow**, and **Life Areas & Daily Plan** milestones are implemented: every existing record can be fully edited, work sessions convert into linked content ideas, a device-local focus timer flows into a logged session (and optionally a linked idea), quick capture understands projects, journal/content drafts autosave locally, dashboard counters and today's summary come from accurate queries, timestamps track task completion, plan-block completion, learning completion, and content publishing, `/review` summarizes the week, and `/plan` brings six life areas (personal, freelance, learning, content, reading, writing) together with a guardrail reminding the user not to let study crowd out project work. The foundation includes env validation, route tests, pagination limits, a seed script, and CI/deploy hardening.

Notion, GitHub, AI generation, publishing adapters, and the CLI are **planned/design-only** and are not implemented. Credentials/OAuth flows should be added before enabling live sync.

## Stack

- Next.js 15 App Router + TypeScript (strict)
- Tailwind CSS v4 + `lucide-react`
- Prisma 6 + PostgreSQL (migrations in `prisma/migrations`)
- Better Auth (email/password, Prisma adapter)
- Zod validation, Vitest tests
- Manual content workflow — no AI provider or automatic publishing

## Run locally

1. Install Node.js 20+ (CI uses Node 22) and PostgreSQL 16+.
2. Copy `.env.example` to `.env`, set `DATABASE_URL`, set `BETTER_AUTH_URL` (e.g. `http://localhost:3000`), and replace `BETTER_AUTH_SECRET` with a random value of at least 32 characters.
3. Install dependencies: `npm install` (or `npm ci`)
4. Generate the Prisma client: `npm run db:generate`
5. Create/apply migrations: `npm run db:migrate` (use `npm run db:deploy` in deployed environments)
6. Optional demo data: `npm run db:seed` (requires a reachable database and applied migrations). By default this creates `demo@soloos.dev` / `soloos-demo-password` plus sample projects (one personal, one freelance with a client), five tasks, one work session, three content ideas (one published with a URL and timestamps), six plan blocks for today covering all six life areas (the reading block includes an article/book link), and four learning items (one completed). Override with `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, and `SEED_USER_NAME`. Re-running skips sample workspace records if the `SoloOS` project already exists for that user (and Prisma 6 prints a deprecation warning for the `package.json#prisma` seed config).
7. Start: `npm run dev` and open `http://localhost:3000`.

Environment variables:

| Variable | Purpose | Notes |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Must start with `postgres://` or `postgresql://` |
| `BETTER_AUTH_SECRET` | Better Auth signing secret | Must be at least 32 characters; replace the example placeholder |
| `BETTER_AUTH_URL` | Public base URL of the app | Must be a valid URL |
| `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` / `SEED_USER_NAME` | Optional seed overrides | Used only by `prisma/seed.mjs` |

At server startup (`src/instrumentation.ts`), the three required variables are validated for the Node.js runtime and the process exits with a clear error if invalid. Validation is skipped during `next build` so CI can build without secrets; configure env vars before starting a server or deploying.

## Current capabilities

- **Authentication**: email/password sign-up, sign-in, sign-out via Better Auth; all data is scoped by user ID.
- **Projects**: create/edit name, description, repo URL, kind (**Personal** or **Freelance**), and optional client name; filter by kind, client-side search (incl. client name), cards show kind badges/client names, archive/reactivate, delete (tasks cascade; work sessions and plan blocks keep existing but lose the project link).
- **Tasks**: create with project and priority 1–5; three-column board; per-card status update; edit title/description/status/priority/project; project filter and client-side search; delete. Entering `DONE` stamps `completedAt`; leaving `DONE` clears it, so "done today" and weekly review counts are accurate.
- **Development journal**: create work sessions with a life-area category (`BUILD`, `LEARNING`, `READING`, `WRITING`, `CONTENT`), details, learnings, blockers, duration, and project; edit all fields; delete; cards show category badges; search sessions/details/learnings/blockers/project/category label and filter by category and project; restore or discard a locally saved form draft (includes category, defaulting to `BUILD`); **turn a session into a content idea** with a linked `workSessionId`, prefilled source, title, format, and angle. Quick-captured `LEARNING` notes are stored as `LEARNING` sessions; other session captures default to `BUILD`.
- **Content studio**: create ideas with title/format; edit title, format, status, source, angle, draft, platform, optional `publishedUrl`, and linked work session; show the source session; status pills and client-side search; per-card status update; delete. Entering `PUBLISHED` stamps `publishedAt` (cleared when leaving), published cards show the publish date and safe external link, and create/edit forms autosave drafts on this device.
- **Focus timer**: sidebar/mobile trigger opens a shared dialog with 25/50/90-minute targets; timer state persists in localStorage across pages/refreshes, reconciles elapsed wall-clock time, pauses/resumes/discards, then prefills a work session with the focus duration and optional linked content idea.
- **Quick capture**: global modal from the sidebar, mobile header/FAB, or `C` shortcut; captures work notes, learnings, content ideas, or tasks. Project selector defaults to the last-used/recent owned project for notes/tasks/learnings, remembers the choice, requires a project for tasks (with link to create one), and keys feedback to the chosen project.
- **Life areas & daily plan** (`/plan`): client screen with previous/today/next date navigation over local `YYYY-MM-DD` keys; all six areas (`PERSONAL`, `FREELANCE`, `LEARNING`, `CONTENT`, `READING`, `WRITING`) shown together; plan blocks can be added, edited, toggled `TODO`/`DONE` (stamping/clearing `completedAt`), and deleted; Personal/Freelance blocks show an optional linked-project selector, while Learning/Content/Reading/Writing blocks replace that selector with an area-aware external reference link input (e.g. **Article or book link** for reading, **Resource link** for learning, **Draft or brief link** for content, **Prompt or reference link** for writing) shown as a safe clickable host chip; a learning pipeline (`PLANNED`, `LEARNING`, `PRACTICING`, `COMPLETED`) tracks notes, optional http/https resource URL, and next action with completion timestamps; a guardrail banner (`needsProjectBlock`) appears when a day has learning blocks but no personal/freelance project block; project pulse summarizes recent project activity; `/api/plan` (`GET` supports `date`/`before`/`status` filters, rejects invalid/conflicting filters) and `/api/learning` provide ownership-scoped CRUD.
- **Weekly review** (`/review`): server-rendered Monday-to-now summary with work sessions (category badges) and focus minutes, tasks completed this week, content published this week (with safe link), plan blocks done this week, completed learning items, a six-area plan/journal breakdown, open task/unpublished idea/open plan/open learning counts, and empty states.
- **Dashboard**: accurate total/open/in-progress/session/idea counts, today's summary (sessions logged, tasks completed today via `completedAt`, ideas added today), weekly review CTA, today's plan panel (with guardrail when project work is missing), learning-in-motion panel/count, focus tasks, recent projects with kind/client info, content pipeline preview, recent work sessions, and an onboarding checklist that shows progress until project → session → idea steps are complete.
- **Local drafts and persistence**: journal form, new content idea form, per-content edit modal, focus timer, and last-used project keep best-effort device-local state via localStorage (keyed versioned keys, no account sync); malformed storage data is ignored safely.
- **UI foundation**: shared `AppShell` and `AuthLayout`, focus-trapped `Modal` with Escape/overlay close, focus restore, and optional `focusKey` refocus when internal dialog views swap, `ConfirmDialog` instead of browser `confirm()`, toast feedback, responsive navigation including `/plan` and `/review` (7-item mobile bottom nav), and reduced-motion support.
- **API foundation**: `withRouteErrorHandling` + `jsonError` log unexpected errors and return `500 { error: "Internal server error" }`; list endpoints accept `?limit=` (default 100, max 200) and `?offset=` and return `meta`; ownership checks return `404`; plan date keys are strictly validated (`YYYY-MM-DD`); plan/learning `resourceUrl` (and content `publishedUrl`) are http/https-only ≤500 chars, nullable on update; completion timestamps follow shared transition rules for tasks, plan blocks, learning items, and content publishing.
- **Automation**: seed script at `prisma/seed.mjs` (2 projects incl. personal/freelance, 5 tasks, 1 work session, 3 content ideas with one published/timestamped, 6 today plan blocks across all six areas (reading block includes a link), 4 learning items with one completed); CI runs Prisma generate, typecheck, lint, tests, and build; deploy is gated on a successful CI run on `main` and applies `prisma migrate deploy` before the Vercel deployment.

## Scripts

| Command | Action |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint with zero warnings allowed |
| `npm run test` | Vitest single run |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Create/apply migrations in development |
| `npm run db:deploy` | Apply pending migrations in deployment |
| `npm run db:seed` | Seed demo user and sample workspace data |

## Deployment

- **CI** (`.github/workflows/ci.yml`) runs on pushes and pull requests to `main`: `npm ci`, `npm run db:generate`, typecheck, lint, tests, build, then uploads `.next/`. No PostgreSQL service or env vars are required because tests mock Prisma/auth; `next build` still logs Better Auth warnings when env vars are unset.
- **Deploy** (`.github/workflows/deploy.yml`) runs after CI completes successfully for a push to `main`: installs deps, generates Prisma client, runs `npm run db:deploy` with the `DATABASE_URL` repository secret, then deploys with Vercel (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` secrets). Production Vercel env vars (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`) must be configured outside this repo; see `.env.example`.

## Product principles

- One source of truth for work sessions and content drafts.
- AI suggests; the user approves.
- Never publish automatically in v0.1.
- Notion remains optional; users should not need to migrate.
- Focus on shipped outcomes, not time spent in the app.

## Verification status

Verified locally on Node 24 / npm 11: `npm run typecheck`, `npm run lint`, `npm run test` (**26 files / 225 tests**), and `npm run build` pass. `node --check prisma/seed.mjs` and `npx prisma validate` pass. Migrations (`20261222000000_init`, `20261226000000_focus_and_flow`, `20261226000001_backfill_content_timestamps`, `20261226053010_life_areas_and_plan`, `20261227021422_plan_item_resource_url`) and `npm run db:seed` were verified against a local PostgreSQL instance (both the local dev database and a freshly created temporary database, including an idempotent re-seed), and live pages/endpoints (dashboard, `/plan`, `/projects`, `/journal`, `/review`, plan/learning CRUD incl. plan resource links, project kind/client, journal category, guardrail) plus timestamp/capture transitions were smoke-tested with curl. Manually verified `next start` without required env vars exits with code `1` and the aggregated configuration error, while with valid env vars it reaches `Ready`. GitHub Actions workflows were reviewed locally but not executed on GitHub.

`next build` without env vars completes but logs Better Auth default-secret/base-URL warnings from module initialization; production env vars must be set before serving. `npx prisma validate` also prints Prisma 6's deprecation notice for the `package.json#prisma` seed configuration (future Prisma 7 will require `prisma.config.ts`).

## Next milestones

- Stage/deploy verification: run migrations and seed against a staging database, configure Vercel env vars, and add component/E2E tests plus UI pagination controls/server-side filtering and rate limiting.
- Account-synced drafts/timer state, daily-plan calendar/carry-over/recurring blocks, and richer weekly/trend analytics per life area.
- OAuth + two-way Notion sync with conflict handling.
- GitHub app/webhook integration for commits, PRs, and issues.
- AI provider adapter that creates drafts from selected journal entries with human approval.
- CLI: `solo capture`, `solo today`, `solo log`.
- Calendar, asset storage, and distribution integrations.
