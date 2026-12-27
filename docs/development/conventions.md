# Coding Conventions

Conventions below are derived from the existing codebase; follow them for consistency. Where no convention exists, prefer simple, typed, minimal patterns already used.

## Language and typing

- TypeScript only (`allowJs: false`), `strict: true`. Avoid `any` and untyped payloads.
- Import via path alias `@/...` for cross-directory imports (e.g. `@/lib/prisma`, `@/components/dashboard`). Relative imports are used for colocated tests and same-folder modules.
- Define small local types for UI props/data (e.g. `type Project = ...` in pages/components) and infer Prisma-facing types where practical.
- Next.js 15 route context params are typed as `{ params }: { params: Promise<{ projectId: string }> }` (resource-specific param name) and awaited before use.

## App Router structure

- Pages live in `src/app/<route>/page.tsx`; root layout/metadata in `src/app/layout.tsx`; shared UI in `src/components/`.
- Default to Server Components; add `"use client"` only for interactive state/effects/event handlers or browser APIs.
- Server-rendered authenticated pages: call `await requireSession()` and use `redirect("/sign-in")` when absent (see `src/app/page.tsx`). Use `export const dynamic = "force-dynamic"` for user-specific dynamic data.
- Client CRUD pages fetch `/api/*` with `fetch`, handle `res.status === 401` by `location.assign("/sign-in")`, and call `load()` after mutations. Wrap them in `AppShell` (pass `onCaptured` when page data should reload after quick capture).
- Auth screens (`/sign-in`, `/sign-up`) use `AuthLayout`.
- Route handlers live at `src/app/api/<resource>/route.ts` and `src/app/api/<resource>/[<resource>Id]/route.ts` (e.g. `[projectId]`, `[taskId]`, `[sessionId]`, `[planItemId]`, `[learningId]`, `[contentId]`); export named HTTP method functions (`GET`, `POST`, `PATCH`, `DELETE`).
- Authenticated feature pages include `/plan` (client daily plan + learning pipeline), `/projects`, `/tasks`, `/journal`, `/content`, and the server-rendered dashboard `/` + weekly review `/review`; navigation lives in `AppShell` (desktop sidebar + 7-item mobile bottom nav).

## API conventions

- Every non-auth route begins with:
  ```ts
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  ```
- Wrap CRUD handlers with `withRouteErrorHandling` from `@/lib/api` and return errors through `jsonError`; unexpected errors log via `console.error` and return `500 { error: "Internal server error" }`. `/api/capture` uses its own `try/catch` and custom `500` message.
- Validate request bodies with Zod `safeParse`; return `400` via `jsonError(error, 400, parsed.error.flatten())` (the `/api/capture` route uses a shared schema in `src/lib/capture.ts` and returns `{ error }` only).
- List endpoints parse `?limit=`/`?offset=` with `parsePagination` (default limit 100, max 200; offset default 0) and return `{ data, meta: { limit, offset } }`. `GET /api/tasks` supports `?status=` and ignores unknown values. `GET /api/plan` supports `date`, `before`, and `status`, rejects conflicts (`date`+`before`) or invalid values with `400` via `jsonError`, includes project `{ id, name, kind }`, and orders `date asc, createdAt asc`. `GET /api/learning` orders `status asc, updatedAt desc`.
- Scope reads and writes by `session.user.id`; for ID routes, fetch with `findFirst({ where: { id, userId } })` and return `404` before update/delete. Validate ownership of linked `projectId` (projects, plan items, capture) / `workSessionId` the same way; skip the lookup when a link is unchanged or cleared to `null`. Optional capture `projectId` is validated before creating anything.
- Timestamp transitions: use `resolveCompletedAt`/`resolvePublishedAt`/`resolvePlanCompletedAt`/`resolveLearningCompletedAt` from `src/lib/transitions.ts` when creating/updating tasks, content, plan items, and learning items. Final statuses are `Task.status = DONE`, `ContentIdea.status = PUBLISHED`, `DailyPlanItem.status = DONE`, and `LearningItem.status = COMPLETED`: entering the final status stamps the timestamp, leaving clears it, and omitted status leaves it untouched. `publishedUrl`, learning `resourceUrl`, and plan-block `resourceUrl` are optional/nullable, max 500 chars, and must be http/https (`isHttpUrl` from `src/lib/url.ts`); validate client-side external links with `safeHttpUrl` and derive display hosts with `urlHostLabel`. Learning `notes` max 10000, `nextAction` max 500, both nullable-cleared on PATCH.
- Life areas/categories: import enum constants, metadata, and type guards from `src/lib/areas.ts` (`PROJECT_KINDS`, `JOURNAL_CATEGORIES`, `PLAN_AREAS`, `LEARNING_STATUSES` and `*_META`); keep route Zod schemas in sync with Prisma enums. Use `localDateKey`/`isValidDateKey`/`shiftDateKey`/`dateKeyToLocalDate`/`formatDateKey` and `needsProjectBlock` from `src/lib/plan.ts`. Plan `date` is a strict local calendar date key (`YYYY-MM-DD`), not a timestamp; the guardrail is advisory UI only (never blocks saving), and all six areas must remain visible together on `/plan`. Plan blocks also accept an optional http/https `resourceUrl`; UI labels/placeholders come from `PLAN_AREA_META[area]` (e.g. **Article or book link** for `READING`) and valid links render as safe hostname chips. Use `isProjectPlanArea` from `src/lib/areas.ts` to show the project selector only for `PERSONAL`/`FREELANCE`; other areas show the reference link input in that slot and clear project links.
- Capture: `LEARNING` creates a `WorkSession` with `category = "LEARNING"`; `WORK_NOTE` defaults to `"BUILD"`.
- Success responses: `{ data: ... }` with `201` for creates, `200` otherwise; deletes return `{ data: { id } }`. Quick capture returns `{ id, type }` with `201` (no `meta`).
- Error responses: `{ error: string }` (plus `details` where Zod flatten is used). Use `404` for missing/unowned records, `409` for capture task with no project, `500` for unexpected failures.
- Prisma access goes through the singleton `src/lib/prisma.ts` (`import { prisma } from "@/lib/prisma"`). Never instantiate `PrismaClient` in routes.
- Keep server-only logic out of client bundles; do not import `@/lib/prisma`, `@/lib/auth`, `@/lib/auth-server`, or `@/lib/env` in `"use client"` files.
- Environment variables are validated by `src/lib/env.ts` (`getEnv`) and invoked at Node startup by `src/instrumentation.ts`; keep validation lazy/build-phase-safe so `next build` succeeds without env vars.

## Authentication

- Server-side session retrieval: `requireSession()` from `@/lib/auth-server`.
- Client-side auth calls: `signIn`, `signUp`, `signOut`, `useSession` from `@/lib/auth-client`.
- Never trust client-provided user/owner IDs; derive user identity exclusively from the session.
- Do not hardcode secrets; read `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` from environment. Replace the `.env.example` secret placeholder in real environments (min 32 characters).

## Database and Prisma

- Schema at `prisma/schema.prisma`; migrations under `prisma/migrations/` with descriptive timestamp folder; do not edit existing applied migration SQL.
- Use `cuid()` IDs, `DateTime @default(now())` / `@updatedAt`, explicit relation names/fields, and intentional referential actions (currently cascades for user-owned resources, `SetNull` for optional project/session links).
- Update both Prisma schema and route Zod schemas when adding/changing fields or enum values (validation is duplicated intentionally per route).
- Schema enums: `TaskStatus` (`TODO`, `IN_PROGRESS`, `DONE`), `ProjectKind` (`PERSONAL`, `FREELANCE`), `JournalCategory` (`BUILD`, `LEARNING`, `READING`, `WRITING`, `CONTENT`), `PlanArea` (`PERSONAL`, `FREELANCE`, `LEARNING`, `CONTENT`, `READING`, `WRITING`), `PlanStatus` (`TODO`, `DONE`), `LearningStatus` (`PLANNED`, `LEARNING`, `PRACTICING`, `COMPLETED`), `ContentStatus` (`IDEA`, `DRAFT`, `READY_TO_RECORD`, `RECORDED`, `EDITING`, `READY_TO_PUBLISH`, `PUBLISHED`), `ContentFormat` (`SHORT_VIDEO`, `CAROUSEL`, `TEXT_POST`, `THREAD`, `NEWSLETTER`).
- Seed data lives in `prisma/seed.mjs` (`npm run db:seed`) and must remain idempotent per demo user.

## UI and styling

- Tailwind CSS v4 via `@import "tailwindcss"` in `src/app/globals.css`; no component library or CSS modules.
- Use existing dark palette/styles (`#07090f` background, `#0d111a` surfaces, white opacity borders, violet accents) and utility classes inline.
- Use shared layout components: authenticated pages inside `AppShell` (with `onCaptured` when a client page needs reload), auth screens inside `AuthLayout`. Global quick capture and focus timer triggers/dialog live in `AppShell` — don't duplicate per page.
- Use shared `Modal` for dialogs (`title`, optional `description`, Escape/overlay close, focus trap/restore, `data-autofocus` on preferred initial field, optional `focusKey` when internal views swap and the previous control unmounts), `ConfirmDialog` instead of browser `confirm()` for deletes, and `Toast`/`useToast` for success feedback. The quick-capture dialog in `AppShell` remains a custom overlay/escape implementation.
- Device-local state (focus timer, last-used project, journal/content drafts) lives in browser localStorage via best-effort helpers in `src/lib/storage.ts`/`src/lib/drafts.ts` with versioned keys (`soloos:focus-timer:v1`, `soloos:last-project-id`, `soloos:journal-draft:v1`, `soloos:content-new-draft:v1`, `soloos:content-edit-draft:v1:<id>`). Journal drafts include `category` defaulting to `BUILD` (unchanged default is not draft content; invalid stored values fall back to `BUILD`). Never store secrets; ignore malformed data safely; do not imply account sync.
- Weekly review boundaries use server local time via `getWeekStart` (Monday 00:00 local) from `src/lib/review.ts`, matching dashboard local-midnight today summary; plan items in `/review` are filtered by date keys from `localDateKey(weekStart)` through `localDateKey(now)`.
- Client pages track loading/submitting/error states inline; use `Loader2` for pending actions and show API error messages in `role="alert"` containers.
- Use `lucide-react` icons.
- Reuse `globals.css` animation helpers (`animate-solo-rise`, `animate-solo-fade`, `animate-solo-dialog`, `solo-card`); respect `prefers-reduced-motion` (already handled globally).
- Include accessibility basics when adding interactive UI: labels/`aria-label`, `role="dialog"`/`aria-modal`/`aria-labelledby` for modals, keyboard Escape closing, focus management, `role="status"`/`role="alert"` for feedback, focus-visible styles.

## Testing conventions

- Colocate unit tests as `<name>.test.ts` next to source.
- Use `vi.hoisted` + `vi.mock` to isolate Prisma/auth/env/Next modules; clear mocks in `beforeEach`; no live DB needed.
- Cover validation boundaries, status codes, ownership checks, linked-record verification, timestamp transitions, date-key/area guard helpers, and URL/host-label validation (incl. plan resource links); extend route tests when changing handlers. For dynamic routes pass `{ params: Promise.resolve({ ... }) }` as the Next.js 15 context.
- Route 500 tests should cover both success/passthrough and unexpected failure logging.
- Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` before opening a PR (matches CI).

## Git and tooling

- ESLint config extends `next/core-web-vitals`; lint must pass with zero warnings (`--max-warnings=0`). `.eslintignore` excludes `.next/`, `node_modules/`, `next-env.d.ts`.
- Commits follow conventional prefixes seen in history (`feat:`, `fix:`, `test:`, `ci:`, `chore:`).
- Do not commit `.env` files, build outputs, or secrets (`.gitignore` already excludes them).
- Do not add dependencies or change configs unnecessarily; repository avoids extra libraries (only lucide-react, zod, better-auth, prisma, next/react/tailwind/testing).
- No formatter (Prettier) config exists; match surrounding style (double quotes, semicolons, 2-space indentation).

## Product guardrails

- AI must remain assistant-only and require human approval; no automatic publishing in v0.1.
- Keep Notion optional/interoperable and preserve the product principles in `docs/PRODUCT.md`.
- When implementing planned integrations, follow the design constraints in `docs/INTEGRATIONS.md` (encrypted tokens, idempotent webhooks, explicit user consent, conflict rules).
