# AGENTS.md — SoloOS

## Project summary

SoloOS is a Next.js 15 App Router web workspace for solo builders: projects, tasks, development journal (work sessions), quick capture, a focus timer, weekly review, and a manual content pipeline (ideas → drafts → published). It is a small monolith using server-rendered dashboard/review data and JSON Route Handlers. The "Daily Driver" milestone (full editing flows, journal→content conversion, accurate dashboard summary, foundation hardening) and the "Focus & Flow" milestone (device-local focus timer → prefilled work session → optional linked content idea, project-aware quick capture, journal search/filter + local draft autosave, weekly `/review` page with accurate `Task.completedAt` / `ContentIdea.publishedAt` timestamps and optional `publishedUrl`) are implemented. Notion, GitHub, AI generation, publishing adapters, and CLI integrations are planned/design-only and are **not implemented**.

## Technology stack

- TypeScript (strict), Next.js 15.5 App Router, React 19
- Tailwind CSS v4, `lucide-react`
- Prisma 6 + PostgreSQL (migrations in `prisma/migrations`; seed at `prisma/seed.mjs`)
- Better Auth 1.7 (email/password, Prisma adapter) at `/api/auth/[...all]`
- Zod for request validation
- Vitest 5 (node env, tests colocated as `*.test.ts`)
- npm; GitHub Actions CI (Node 22) + Vercel deploy workflow

## Important locations

- `src/app/page.tsx` — server-rendered, auth-gated dashboard (Prisma lists + accurate count queries/today summary using `completedAt`)
- `src/app/review/page.tsx` — server-rendered, auth-gated weekly review (Monday local midnight → now: sessions/minutes, completed tasks, published content, open loops)
- `src/app/{projects,tasks,journal,content}/page.tsx` — client CRUD screens with edit modals, search/filter, confirm dialog, toasts; journal/content forms autosave device-local drafts; content shows `publishedUrl`/`publishedAt`
- `src/app/sign-in/page.tsx`, `src/app/sign-up/page.tsx` — auth UI
- `src/app/api/**/route.ts` — route handlers (capture, projects, tasks, sessions, content, auth), all CRUD routes wrapped in `withRouteErrorHandling`
- `src/components/` — `app-shell.tsx` (nav incl. `/review` + focus timer trigger/dialog + global project-aware quick capture + profile + toast), `focus-timer.tsx` (focus timer hook/dialog), `dashboard.tsx` (server dashboard + onboarding checklist + review CTA), `modal.tsx` (shared focus-trapped dialog with optional `focusKey` for internal view swaps), `confirm-dialog.tsx`, `toast.tsx`, `auth-layout.tsx`, `local-weather-card.tsx`, `profile-menu.tsx`
- `src/lib/` — `prisma.ts` singleton, `auth.ts`/`auth-client.ts`/`auth-server.ts` (`requireSession`), `capture.ts` schema (optional `projectId`), `api.ts` (`jsonError`, `withRouteErrorHandling`, `parsePagination`), `env.ts` (Zod env validation), `focus-timer.ts`, `storage.ts`, `drafts.ts`, `review.ts`, `transitions.ts` (`resolveCompletedAt`/`resolvePublishedAt`), `url.ts` (`isHttpUrl`/`safeHttpUrl`)
- `src/instrumentation.ts` — Node startup env validation (skips edge runtime and `phase-production-build`; logs and exits on invalid env)
- `prisma/schema.prisma` — models `User`, `Session`, `Account`, `Verification`, `Project`, `Task` (+`completedAt`), `WorkSession`, `ContentIdea` (+`publishedUrl`, `publishedAt`)
- `prisma/seed.mjs` — idempotent demo user/workspace seed (invoked via `npm run db:seed`; 2 projects, 5 tasks, 1 work session, 3 content ideas with 1 published/timestamped)
- `prisma/migrations/` — initial schema, `20261226000000_focus_and_flow` fields, `20261226000001_backfill_content_timestamps` for pre-existing done/published rows
- `.env.example` — `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (seed overrides `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, `SEED_USER_NAME`)
- `.github/workflows/ci.yml` (explicit `db:generate`), `.github/workflows/deploy.yml` (gated on CI success, runs `db:deploy`)
- `docs/` contains `PRODUCT.md`, `ROADMAP.md`, `INTEGRATIONS.md`, `architecture/` (overview, system design, directory structure, data flow, integrations), `development/` (setup, testing, conventions), and `planning/next-features.md` (Focus & Flow + Daily Driver status and future planning checklist).

## Architecture documentation

- `docs/architecture/overview.md` — purpose, stack, components, deployment, gaps
- `docs/architecture/system-design.md` — data model, request lifecycle, authorization, capture logic, UI architecture
- `docs/architecture/directory-structure.md` — full file layout
- `docs/architecture/data-flow.md` — auth, dashboard, capture, CRUD, persistence flows
- `docs/architecture/integrations.md` — implemented (Better Auth, weather) vs planned (Notion/GitHub/AI)
- `docs/planning/next-features.md` — Focus & Flow and Daily Driver status, next milestones, delivery/planning checklist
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

Current baseline (verified locally): typecheck, lint, build, and **21 test files / 160 tests** pass (new Focus & Flow helper tests cover focus timer state/restore, drafts parsing, transitions, review week boundaries, and URL safety; route tests cover project-aware capture and completion/publish timestamps). Coverage includes capture/domain libs, env validation, API helpers, instrumentation, auth config + route mounting, and route tests for every resource (401/400/404/200/201 plus wrapper 500 tests). Seed syntax and `prisma validate` pass; migrations and `npm run db:seed` were verified against local PostgreSQL (dev DB and a fresh temporary DB, including idempotent re-seed); live pages/endpoints were smoke-tested with curl. `next start` was manually verified to exit with code `1` when required env vars are missing and to start with valid env values. GitHub Actions workflows have not been run on GitHub.

## Project conventions

- All non-auth API routes: `requireSession()` → 401; Zod `safeParse` → 400 with `{ error, details? }`; ownership check via `userId` → 404; Prisma via `@/lib/prisma` singleton.
- Wrap CRUD handlers with `withRouteErrorHandling` and return errors through `jsonError` from `@/lib/api`; unexpected errors log to the server and return `500 { error: "Internal server error" }`. `/api/capture` has its own `try/catch` and custom 500 message.
- List endpoints use `parsePagination` (`limit` default 100, max 200; `offset` default 0) and return `{ data, meta: { limit, offset } }`. Success shape `{ data: ... }` (create 201); deletes `{ data: { id } }`; `/api/capture` returns `{ id, type }` without `meta`.
- Timestamp transitions: `Task.completedAt` is stamped when entering `DONE`, cleared when leaving `DONE`, and untouched when status is omitted; `ContentIdea.publishedAt` follows the same rule for `PUBLISHED`. Use `resolveCompletedAt`/`resolvePublishedAt` from `src/lib/transitions.ts`. `publishedUrl` is optional/nullable, max 500 chars, and must be http/https (`isHttpUrl`).
- Always derive user identity from the session and scope queries by `session.user.id`; verify ownership of linked `projectId`/`workSessionId` (and optional capture `projectId`; unowned/missing → 404) before writes.
- Next.js 15 dynamic route `params` are Promises and must be awaited.
- Client components need `"use client"`; never import Prisma/auth server modules into them. Client pages redirect to `/sign-in` on 401.
- Device-local persistence (focus timer, last-used project, form drafts) uses best-effort helpers in `src/lib/storage.ts`/`src/lib/drafts.ts` with versioned localStorage keys; never store secrets or treat them as account-synced data.
- Weekly review uses server local time: week starts Monday 00:00 local (`getWeekStart` in `src/lib/review.ts`), matching dashboard local-midnight boundaries.
- Keep route Zod schemas in sync with `prisma/schema.prisma` enums/fields; do not edit applied migration SQL.
- Match existing Tailwind dark styling and `lucide-react` icons; animations/reduced-motion live in `src/app/globals.css`.
- Wrap authenticated pages in `AppShell` (pass `onCaptured` for client-side data reload); wrap auth screens in `AuthLayout`. Shared quick capture lives in `AppShell`—do not duplicate capture modals per page.
- Use shared `Modal` (focus trap, `[data-autofocus]`, Escape/overlay close, focus restore, optional `focusKey` refocus when swapping internal views), `ConfirmDialog` (not `confirm()`), and `Toast`/`useToast` for success feedback. The focus timer dialog uses shared `Modal`; the quick-capture dialog still has its own overlay/autofocus/Escape handling.
- Env vars are validated in `src/instrumentation.ts` through `getEnv()` from `src/lib/env.ts` on Node server start (skipped during build/edge). Keep validation lazy or build-phase-safe so `next build` succeeds without env vars.
- Builds succeed without env vars, but Better Auth logs default-secret/base-URL warnings during build; configure env vars for real deployments. Invalid/missing env at server startup logs the aggregated error and exits with code 1.
- `prisma/seed.mjs` is idempotent for a given user: if a project named `SoloOS` exists it skips sample records; credential account password is hashed with `better-auth/crypto`. Prisma 6 prints a deprecation warning for the `package.json#prisma` seed config (future Prisma 7 will need `prisma.config.ts`).
- Backfill migration `20261226000001_backfill_content_timestamps` sets `completedAt`/`publishedAt` from `updatedAt` for existing DONE/PUBLISHED rows before the new fields existed.
- Commits use conventional prefixes (`feat:`, `fix:`, `test:`, `ci:`, `chore:`).

## Operational warnings

- Never commit `.env*` (except `.env.example`), secrets, `.next/`, or `*.tsbuildinfo`.
- `BETTER_AUTH_SECRET` in `.env.example` is a placeholder—replace in real environments. `.env.example`'s placeholder currently satisfies the 32-char length check, but is not secure.
- CI/deploy workflows do not provision PostgreSQL. Tests mock Prisma/auth; `next build` runs without env vars. Deploy runs `npm run db:deploy` with the `DATABASE_URL` GitHub secret (the DB user needs migration privileges), but production Vercel env vars (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`) and Vercel secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) are external to the repo and not configured here. Deploy is gated on a successful CI `workflow_run` for a `main` push; workflows have not been executed on GitHub in this environment.
- Product guardrails: AI suggests, human approves; never auto-publish; Notion remains optional; no Notion/GitHub/AI/publishing/CLI code exists yet.
- Known gaps: no middleware/centralized auth, no rate limiting, no UI pagination controls (API accepts `limit`/`offset`, clients search/filter within the first 100 records), no component/E2E/browser-automation tests or coverage thresholds (live pages/endpoints were curl-smoke-tested only), no `DailyReview` model or future integration models, docs list future entities not in schema. Focus timer, drafts, and last-used project are device-local localStorage only (no cross-device/account sync); weekly review uses server local timezone and pre-existing done/published rows rely on `updatedAt` backfill.
- The quick-capture dialog in `AppShell` has its own overlay/autofocus/Escape handling rather than the shared focus-trapped `Modal`; the focus timer dialog uses shared `Modal` with `focusKey` across its timer/session/logged/idea views.
- Do not invent architecture or integrations; mark unknowns explicitly when updating docs.
