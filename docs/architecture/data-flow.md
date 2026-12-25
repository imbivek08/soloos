# Data Flow

## 1. Authentication flow

```
Browser (/sign-up or /sign-in)
  → authClient.signUp.email / signIn.email (Better Auth React client)
  → POST /api/auth/[...all]
  → Better Auth (Prisma adapter) → PostgreSQL (user/account/session/verification)
  → sets session cookie
  → client navigates to "/"
  → server page calls requireSession() → auth.api.getSession(headers)
  → if null, redirect /sign-in
```

- Sign out uses `signOut()` from the client, clears the session, then `location.assign("/sign-in")`.
- Session cookie details are managed by Better Auth defaults (not customized in this repo).
- `requireSession()` is used by both the server dashboard page and every non-auth API route.
- Demo user/credential records can be created by `npm run db:seed` (`prisma/seed.mjs`) using `better-auth/crypto` password hashing; the script is idempotent and skips sample workspace records if a `SoloOS` project already exists for the user.

## 2. Dashboard read flow (server)

```
GET /
  → requireSession()
  → compute startOfDay (server local midnight)
  → Prisma (parallel, scoped by userId)
      Preview lists:
        Project.findMany({ take: 5, _count.tasks })
        Task.findMany({ status != DONE, take: 6, include project })
        WorkSession.findMany({ take: 4, include project })
        ContentIdea.findMany({ take: 5 })
      Accurate counts:
        project.count()
        task.count(status != DONE)
        task.count(status = IN_PROGRESS)
        workSession.count()
        contentIdea.count()
      Today counts (>= startOfDay):
        workSession.count(startedAt >= startOfDay)
        task.count(status = DONE, updatedAt >= startOfDay)
        contentIdea.count(createdAt >= startOfDay)
  → map to plain view props (dates formatted server-side)
  → <AppShell><Dashboard .../></AppShell> server component renders
```

`Dashboard` displays stat cards, today's summary, an onboarding checklist (Create project → Log session → Shape idea) shown until all three are complete, focus tasks, previews, and a compact `LocalWeatherCard`. The weather widget is client-only: local time from browser timezone, optional geolocation → direct Open-Meteo and BigDataCloud requests (see `integrations.md`).

## 3. Quick capture flow

```
AppShell "Quick capture" (sidebar button, mobile + FAB, keyboard "C")
  → POST /api/capture { text, kind }
  → requireSession()
  → captureSchema validation (trimmed, 1–5000 chars, allowed kind)
  ├── CONTENT_IDEA → ContentIdea.create(title=text[0:120], source=text, SHORT_VIDEO, IDEA)
  ├── TASK → Project.findFirst(userId, order updatedAt desc)
  │            ├── none → 409
  │            └── found → Task.create(title=text[0:180], description=text, projectId)
  ├── WORK_NOTE → WorkSession.create(summary=text[0:180], details=text)
  └── LEARNING → WorkSession.create(summary=text[0:180], learnings=text)
  → 201 { id, type } (or 400/401/409/500)
  → on success client closes dialog, shows toast, invokes optional page onCaptured() callback, router.refresh()
```

Capturing a `TASK` always attaches to the user's most recently updated project and uses default status `TODO` and priority `2`. There is no project picker in quick capture.

## 4. CRUD flows (client pages → API → DB)

All CRUD endpoints share: `withRouteErrorHandling` → session check → Zod parse → ownership check (for IDs) → Prisma query scoped by user → JSON response. List endpoints wrap results with `meta: { limit, offset }` from `parsePagination` (default limit 100, max 200).

- **Projects** (`/projects`)
  - Load: `GET /api/projects?limit=&offset=` → projects with `_count.tasks` and `_count.sessions`, ordered `updatedAt desc`; client loads first 100 and filters by name/description/repoUrl.
  - Create: `POST /api/projects` (`name`, optional `description`, optional `repoUrl` URL-or-empty); form exposes all three; success toast and reload.
  - Edit: `PATCH /api/projects/:id` from edit modal (`name`, `description`, `repoUrl`, `status` `ACTIVE | ARCHIVED`) for archive/reactivate; success toast and reload.
  - Delete: `DELETE /api/projects/:id` after `ConfirmDialog` (cascade deletes tasks; work sessions `projectId` set null); success toast and reload.
- **Tasks** (`/tasks`)
  - Load: `GET /api/tasks` with project included, ordered priority asc then createdAt desc; also loads `GET /api/projects` for form/filter. Client shows three-column board and filters by project and title/description/project search.
  - Create: `POST /api/tasks` requires `projectId` owned by user; UI exposes title, project, priority 1–5.
  - Update status: `PATCH /api/tasks/:id` with `{ status }` via per-card select; success toast and reload.
  - Edit: `PATCH /api/tasks/:id` from edit modal (`title`, `description`, `status`, `priority` 1–5, `projectId`); moving to another project verifies ownership; success toast and reload.
  - Delete: `DELETE /api/tasks/:id` after `ConfirmDialog`; success toast and reload.
- **Journal** (`/journal`)
  - Load: `GET /api/sessions` with project, ordered `startedAt desc`; also loads `GET /api/projects` for form.
  - Create: `POST /api/sessions` (`summary`, optional `details`, `learnings`, `blockers`, `durationMin`, `projectId`); UI exposes all fields; success toast and reload.
  - Edit: `PATCH /api/sessions/:id` from edit modal for all fields; `projectId` verified if linked/changed; success toast and reload.
  - Convert to content: "Turn into content idea" modal shows prefilled title (session summary), format, optional angle; `POST /api/content` with `title`, `format`, `angle`, `source` (session details or summary), and `workSessionId`; success state links to `/content`.
  - Delete: `DELETE /api/sessions/:id` after `ConfirmDialog` (linked content ideas get `workSessionId = null`); success toast and reload.
- **Content** (`/content`)
  - Load: `GET /api/content`, ordered `updatedAt desc`, including linked `workSession` id/summary; also loads `GET /api/sessions` for the edit modal's session picker. Client filters by stage pills, search, and per-card status select.
  - Create: `POST /api/content` (`title` required; optional source/angle/format/status/draft/platform/workSessionId; `workSessionId` verified owned); UI exposes title and format, defaulting status to `IDEA`; success toast and reload.
  - Update status: `PATCH /api/content/:id` with `{ status }` via per-card select; success toast and reload.
  - Edit: `PATCH /api/content/:id` from edit modal (`title`, `format`, `status`, `source`, `angle`, `draft`, `platform`, `workSessionId`); changing/clearing `workSessionId` re-verifies or skips ownership lookup as appropriate; success toast and reload.
  - Delete: `DELETE /api/content/:id` after `ConfirmDialog`; success toast and reload.

## 5. Validation and error data flow

- Request body is parsed with `req.json()`; Zod `safeParse` failures return `400 { error, details: parsed.error.flatten() }` via `jsonError` (extracted schemas; `/api/capture` returns only `{ error }`).
- Auth failures return `401 { error: "Unauthorized" }`; missing/unowned resources and unowned linked IDs return `404` with resource-specific error; capture task without project returns `409`.
- List/create/update/delete success responses use `{ data: ... }` (lists add `meta`); capture uses `{ id, type }`.
- Unexpected exceptions in CRUD routes are caught by `withRouteErrorHandling`, logged server-side, and returned as `500 { error: "Internal server error" }`; `/api/capture` returns `500 { error: "Unable to save capture" }`.
- Client pages special-case 401 by redirecting to `/sign-in`; form/action errors render inline `role="alert"` messages, deletes surface errors inside `ConfirmDialog`, and successful mutations show a shared toast then reload.

## 6. Persistence relationship flow

```
User 1─* Project 1─* Task
User 1─* WorkSession *─0..1 Project
User 1─* ContentIdea *─0..1 WorkSession

Deletion effects:
  User deleted  → cascades Project, Task, WorkSession, ContentIdea, Session, Account; Verification.userId set null
  Project deleted → cascades Task; WorkSession.projectId set null
  WorkSession deleted → ContentIdea.workSessionId set null
```

No background jobs, queues, webhooks, or scheduled sync flows exist in the current code.

## 7. Build/test/env data flow (offline)

- Vitest runs unit, helper, config, and route-handler tests in Node with mocked auth/Prisma/env modules; no database or network is required.
- CI installs dependencies, runs `npm run db:generate`, typechecks, lints, tests, and builds without provisioning PostgreSQL or setting env vars.
- `src/instrumentation.ts` validates env at Node server startup and exits on invalid config, but skips validation during `NEXT_PHASE === "phase-production-build"` and for non-Node runtimes, so `next build` completes offline. Better Auth still initializes during build and logs default-secret/base-URL warnings when env vars are absent.
- The deploy workflow runs `prisma migrate deploy` (`npm run db:deploy`) with the `DATABASE_URL` secret after CI succeeds on `main`, before deploying to Vercel; this path has not been executed live in this environment.
