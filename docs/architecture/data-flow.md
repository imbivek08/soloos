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

## 2. Dashboard and weekly review read flows (server)

### Dashboard (`GET /`)

```
GET /
  → requireSession()
  → compute startOfDay (server local midnight) and todayKey = localDateKey()
  → Prisma (parallel, scoped by userId)
      Preview lists / selectors:
        Project.findMany({ take: 5, _count.tasks })           // incl. kind/clientName
        Task.findMany({ status != DONE, take: 6, include project })
        WorkSession.findMany({ take: 4, include project })
        ContentIdea.findMany({ take: 5 })
        DailyPlanItem.findMany({ date = todayKey, include project {id,name,kind} })
        LearningItem.findMany({ status != COMPLETED, take: 4 })
      Accurate counts:
        project.count()
        task.count(status != DONE)
        task.count(status = IN_PROGRESS)
        workSession.count()
        contentIdea.count()
        learningItem.count(status != COMPLETED)
      Today counts (>= startOfDay):
        workSession.count(startedAt >= startOfDay)
        task.count(completedAt >= startOfDay)
        contentIdea.count(createdAt >= startOfDay)
  → map to plain view props (dates formatted server-side)
  → <AppShell><Dashboard .../></AppShell> server component renders
```

`Dashboard` displays stat cards, today's summary (including Weekly review link and plan/learning pills), an onboarding checklist (Create project → Log session → Shape idea) shown until all three are complete, today's plan panel (all six areas + `needsProjectBlock` guardrail alert + safe link host chips from `resourceUrl`), learning-in-motion panel, focus tasks, projects with kind/client info, previews, and a compact `LocalWeatherCard`. Today's done count uses `Task.completedAt` stamped on entering `DONE` (and cleared on reopen), with existing done rows backfilled from `updatedAt`; editing a done task no longer affects the count. The weather widget is client-only: local time from browser timezone, optional geolocation → direct Open-Meteo and BigDataCloud requests (see `integrations.md`).

### Weekly review (`GET /review`)

```
GET /review
  → requireSession() → redirect /sign-in if absent
  → weekStart = getWeekStart(now)  (Monday 00:00 server local time)
  → weekStartKey = localDateKey(weekStart); todayKey = localDateKey(now)
  → Prisma (parallel, scoped by userId)
      Task.findMany({ completedAt >= weekStart, include project, orderBy completedAt desc })
      ContentIdea.findMany({ publishedAt >= weekStart, orderBy publishedAt desc })
      WorkSession.findMany({ startedAt >= weekStart, include project, orderBy startedAt desc })
      DailyPlanItem.findMany({ date >= weekStartKey && <= todayKey, include project, orderBy [date asc, createdAt asc] })
      LearningItem.findMany({ completedAt >= weekStart, orderBy completedAt desc })
      Task.count({ status != DONE })
      ContentIdea.count({ status != PUBLISHED })
      LearningItem.count({ status != COMPLETED })
      DailyPlanItem.count({ date = todayKey, status != DONE })
  → sum session.durationMin (nulls ignored); done plan count; PLAN_AREAS breakdown; session counts by JOURNAL_CATEGORIES
  → <AppShell><WeeklyReview .../></AppShell> server render
```

The page shows 4 metric cards (work sessions + focus minutes, tasks completed, content published, plan blocks done), open-loop links (counts of open tasks, unpublished ideas, today's open plan blocks, open learning items), "Life areas this week" (six-area plan progress bars + journal session counts by category), "Learning this week" (completed learning with next action/date), completed task entries with project/completion date, published entries with safe external `publishedUrl` links (`safeHttpUrl`), week work-session entries with category badges, and empty states guiding back to `/tasks`, `/content`, `/journal`, or `/plan`.

## 3. Quick capture flow

```
AppShell "Quick capture" (sidebar button, mobile + FAB, keyboard "C")
  → load owned projects, default picker to last-used project (localStorage soloos:last-project-id)
    or first project; picker hidden for CONTENT_IDEA
  → POST /api/capture { text, kind, projectId? }
  → requireSession()
  → captureSchema validation (trimmed text 1–5000, allowed kind, optional trimmed projectId)
  → if projectId supplied: Project.findFirst({ id, userId })
      └── none → 404 { error: "Project not found" } (no record created)
  ├── CONTENT_IDEA → ContentIdea.create(title=text[0:120], source=text, SHORT_VIDEO, IDEA)
  │                     (UI omits projectId; project ignored by create payload)
  ├── TASK → target project = chosen project OR latest updated project for user
  │            ├── none → 409 { error: "Create a project before capturing a task" }
  │            └── found → Task.create(title=text[0:180], description=text, projectId)
  ├── WORK_NOTE → WorkSession.create(summary=text[0:180], details=text, category="BUILD", projectId if chosen)
  └── LEARNING → WorkSession.create(summary=text[0:180], learnings=text, category="LEARNING", projectId if chosen)
  → 201 { id, type } (or 400/401/404/409/500)
  → on success client closes dialog, shows landing toast naming chosen project (or personal
    journal / most-recent project), invokes onCaptured()/router.refresh(), and stores chosen
    projectId in localStorage
```

Tasks accept a chosen project or fall back to the most recently updated project for backwards-compatible payloads; tasks are created with default status `TODO` and priority `2`. The UI disables task capture with a link to `/projects` when the user has no projects (the API also enforces `409`). Quick capture still uses its own overlay/focus handling rather than shared `Modal`.

## 4. CRUD flows (client pages → API → DB)

All CRUD endpoints share: `withRouteErrorHandling` → session check → Zod parse → ownership check (for IDs) → Prisma query scoped by user → JSON response. List endpoints wrap results with `meta: { limit, offset }` from `parsePagination` (default limit 100, max 200).

- **Projects** (`/projects`)
  - Load: `GET /api/projects?limit=&offset=` → projects with `_count.tasks` and `_count.sessions`, ordered `updatedAt desc`; client loads first 100 and filters by name/description/repoUrl/clientName and by `kind` (`ALL | PERSONAL | FREELANCE`).
  - Create: `POST /api/projects` (`name`, optional `description`, optional `repoUrl` URL-or-empty, optional `kind` `PERSONAL | FREELANCE` default `PERSONAL`, optional `clientName` trimmed 1–120 or omitted); form exposes name/kind/client/description/repoUrl; success toast and reload.
  - Edit: `PATCH /api/projects/:id` from edit modal (`name`, `description`, `repoUrl`, `kind`, `clientName` incl. clearing via `null`, `status` `ACTIVE | ARCHIVED`) for archive/reactivate; success toast and reload.
  - Delete: `DELETE /api/projects/:id` after `ConfirmDialog` (cascade deletes tasks; work sessions and plan items keep existing but `projectId` set null); success toast and reload.
- **Tasks** (`/tasks`)
  - Load: `GET /api/tasks` with project included, ordered priority asc then createdAt desc; also loads `GET /api/projects` for form/filter. Client shows three-column board and filters by project and title/description/project search.
  - Create: `POST /api/tasks` requires `projectId` owned by user; UI exposes title, project, priority 1–5. If status is `DONE`, `completedAt` is stamped.
  - Update status: `PATCH /api/tasks/:id` with `{ status }` via per-card select; entering `DONE` stamps `completedAt`, leaving `DONE` clears it, repeated `DONE`/omitted-status updates preserve it; success toast and reload.
  - Edit: `PATCH /api/tasks/:id` from edit modal (`title`, `description`, `status`, `priority` 1–5, `projectId`); moving to another project verifies ownership; status transitions apply timestamp rule; success toast and reload.
  - Delete: `DELETE /api/tasks/:id` after `ConfirmDialog`; success toast and reload.
- **Journal** (`/journal`)
  - Load: `GET /api/sessions` with project, ordered `startedAt desc`; also loads `GET /api/projects` for form/filter. Client searches summary/details/learnings/blockers/project and filters by project over loaded records.
  - Create: `POST /api/sessions` (`summary`, optional `details`, `learnings`, `blockers`, `category` `BUILD | LEARNING | READING | WRITING | CONTENT` default `BUILD`, `durationMin`, `projectId`); UI exposes all fields including category; success clears local draft and reloads with toast.
  - Draft autosave: journal form state (incl. category with default `BUILD`; an unchanged default is not counted as draft content) is saved to localStorage (`soloos:journal-draft:v1`) after hydration, restored with banner/discard on return, and cleared on submit/discard.
  - Edit: `PATCH /api/sessions/:id` from edit modal for all fields; `projectId` verified if linked/changed; success toast and reload.
  - Convert to content: "Turn into content idea" modal shows prefilled title (session summary), format, optional angle; `POST /api/content` with `title`, `format`, `angle`, `source` (session details or summary), and `workSessionId`; success state links to `/content`.
  - Delete: `DELETE /api/sessions/:id` after `ConfirmDialog` (linked content ideas get `workSessionId = null`); success toast and reload.
- **Content** (`/content`)
  - Load: `GET /api/content`, ordered `updatedAt desc`, including linked `workSession` id/summary plus `publishedAt`/`publishedUrl`; also loads `GET /api/sessions` for the edit modal's session picker. Client filters by stage pills, search (title/source/angle/draft/platform/publishedUrl/linked session), and per-card status select.
  - Create: `POST /api/content` (`title` required; optional source/angle/format/status/draft/platform/publishedUrl/workSessionId; `workSessionId` verified owned, `publishedUrl` http/https ≤500); UI exposes title and format, defaulting status to `IDEA`; entering `PUBLISHED` stamps `publishedAt`; success clears local draft and reloads.
  - Draft autosave: new-content form saves title/format under `soloos:content-new-draft:v1`; edit modal saves changed fields per idea under `soloos:content-edit-draft:v1:<id>`; both restore/discard and clear on submit/delete.
  - Update status: `PATCH /api/content/:id` with `{ status }` via per-card select; entering `PUBLISHED` stamps `publishedAt`, leaving `PUBLISHED` clears it; success toast and reload.
  - Edit: `PATCH /api/content/:id` from edit modal (`title`, `format`, `status`, `source`, `angle`, `draft`, `platform`, `publishedUrl`, `workSessionId`); `publishedUrl` input is shown when status is `PUBLISHED` and can be cleared (`null`); changing/clearing `workSessionId` re-verifies or skips ownership lookup; status transitions apply publish timestamp rule; success toast and reload. Published cards show the stored URL as an external link only after `safeHttpUrl` validation.
  - Delete: `DELETE /api/content/:id` after `ConfirmDialog`; success clears any edit draft and reloads.
- **Daily plan** (`/plan`)
  - Load: `GET /api/plan?date=YYYY-MM-DD` for the selected local day (prev/today/next date navigation via `localDateKey`/`shiftDateKey`), ordered `createdAt asc`, including `project { id, name, kind }` and optional `resourceUrl`; `/plan` also loads `GET /api/learning`, `GET /api/projects`, `GET /api/sessions` (first 100 each) for pipeline/project pulse/linking. Client shows all six areas, plan progress, and project pulse; valid `resourceUrl` values render as safe clickable hostname chips.
  - Create: `POST /api/plan` (`title` 1–180, `area`, `date` local `YYYY-MM-DD`, optional `projectId`, optional http/https `resourceUrl` ≤500); optional project must be owned (404) and cleared/omitted becomes `null`; the form shows a linked-project selector only for Personal/Freelance areas, while Learning/Content/Reading/Writing replace it with an area-aware optional link field (e.g. **Article or book link** for reading, **Resource link** for learning, **Draft or brief link** for content, **Prompt or reference link** for writing) and clear any selected project when switched; success toast and reload day.
  - Toggle/edit: `PATCH /api/plan/:planItemId` from toggle checkbox or edit modal (`title`, `area`, `date`, `projectId` nullable, `resourceUrl` nullable, `status`); switching to a non-project area clears/sends `projectId: null`; `DONE` entry stamps `completedAt`, leaving clears it, repeated `DONE`/omitted status preserves it; success toast and reload.
  - Delete: `DELETE /api/plan/:planItemId` after `ConfirmDialog`; success toast and reload.
  - Guardrail: `/plan` and dashboard call `needsProjectBlock(planItems.map(item => item.area))`; shows reminder when a `LEARNING` block exists without `PERSONAL`/`FREELANCE`; never prevents saving.
- **Learning pipeline** (`/plan`)
  - Load: `GET /api/learning` (status asc, updatedAt desc, first 100) alongside `/plan` data; UI shows pipeline stages/status counts.
  - Create/edit: `POST /api/learning` / `PATCH /api/learning/:learningId` (`title` 1–180, nullable/optional `notes` ≤10000, `resourceUrl` http/https ≤500, `nextAction` ≤500, `status` `PLANNED | LEARNING | PRACTICING | COMPLETED`); UI exposes all fields; `PATCH` allows `null` to clear optional fields; status select updates directly.
  - Completion: entering `COMPLETED` stamps `completedAt`; leaving clears it; repeated `COMPLETED`/omitted status preserves it.
  - Delete: `DELETE /api/learning/:learningId` after `ConfirmDialog`; success toast and reload.

## 5. Validation and error data flow

- Request body is parsed with `req.json()`; Zod `safeParse` failures return `400 { error, details: parsed.error.flatten() }` via `jsonError` (extracted schemas; `/api/capture` returns only `{ error }`).
- Auth failures return `401 { error: "Unauthorized" }`; missing/unowned resources and unowned linked IDs (projects, work sessions, plan `projectId`) or optional capture `projectId` return `404` with resource-specific error (`Project not found`, `Work session not found`, `Plan item not found`, `Learning item not found`, etc.); capture task without project returns `409`.
- `publishedUrl`, learning `resourceUrl`, and plan `resourceUrl` reject non-URLs and non-http/https schemes (e.g. `javascript:`) with `400` (`Invalid content` / `Invalid learning item` / `Invalid plan item`); `null` clears them on update. Plan/learning title/area/status/date validation errors return `400` (`Invalid plan item` / `Invalid learning item`); `GET /api/plan` rejects invalid `date`/`before`/`status` or conflicting `date`+`before` with `400 { error }`.
- List/create/update/delete success responses use `{ data: ... }` (lists add `meta`); capture uses `{ id, type }`.
- Unexpected exceptions in CRUD routes are caught by `withRouteErrorHandling`, logged server-side, and returned as `500 { error: "Internal server error" }`; `/api/capture` returns `500 { error: "Unable to save capture" }`.
- Client pages special-case 401 by redirecting to `/sign-in`; form/action errors render inline `role="alert"` messages, deletes surface errors inside `ConfirmDialog`, and successful mutations show a shared toast then reload. Local draft helper failures are swallowed so unavailable storage never blocks forms.

## 6. Persistence relationship flow

```
User 1─* Project 1─* Task
User 1─* WorkSession *─0..1 Project
User 1─* ContentIdea *─0..1 WorkSession
User 1─* DailyPlanItem *─0..1 Project
User 1─* LearningItem
Project 1─* DailyPlanItem (optional link, SetNull)

Timestamp rules (via generic completion timestamp helper):
  Task.completedAt          stamped entering DONE, cleared leaving DONE, nullable
  DailyPlanItem.completedAt stamped entering DONE, cleared leaving DONE, nullable
  ContentIdea.publishedAt   stamped entering PUBLISHED, cleared leaving PUBLISHED, nullable
  LearningItem.completedAt  stamped entering COMPLETED, cleared leaving COMPLETED, nullable
  ContentIdea.publishedUrl  optional http/https string (validated in routes), not a relation
  LearningItem.resourceUrl  optional http/https string (validated in routes), not a relation
  DailyPlanItem.resourceUrl optional http/https string (validated in routes), not a relation
  Backfill migration copies updatedAt for legacy rows whose status is DONE/PUBLISHED

Defaults/constraints:
  Project.kind defaults PERSONAL; WorkSession.category defaults BUILD
  DailyPlanItem(date YYYY-MM-DD local calendar key, area PlanArea, status TODO default, optional resourceUrl), indexes (userId,date)/(userId,status)
  LearningItem(status PLANNED default), index (userId,status)

Deletion effects:
  User deleted  → cascades Project, Task, WorkSession, ContentIdea, DailyPlanItem, LearningItem, Session, Account; Verification.userId set null
  Project deleted → cascades Task; WorkSession.projectId and DailyPlanItem.projectId set null
  WorkSession deleted → ContentIdea.workSessionId set null
```

No background jobs, queues, webhooks, or scheduled sync flows exist in the current code.

## 7. Client-side local persistence flow

Browser localStorage (best-effort; unavailable storage and malformed JSON are ignored):

- `soloos:focus-timer:v1` — `{ status, targetMin, startedAt, accumulatedMs }` restored via `deserializeFocusTimer` (validates bounds/types, finishes/caps elapsed past target, re-anchors clock-backward sessions). `useFocusTimer` writes on state changes, ticks every second while running, and reconciles on visibility/focus/pageshow. On completion the dialog stops/resets the timer, posts the prefilled work session to `/api/sessions`, optionally posts a linked content idea to `/api/content`, and triggers `onCaptured`/`router.refresh`.
- `soloos:last-project-id` — last chosen capture/focus project; `AppShell` uses it to default the project picker when still owned.
- `soloos:journal-draft:v1` — journal form fields (summary, details, learnings, blockers, category, duration, projectId) parsed defensively; restored with banner/discard, cleared on save/discard. `category` defaults to `BUILD` so an unchanged default does not count as draft content; invalid stored categories fall back to `BUILD`.
- `soloos:content-new-draft:v1` and `soloos:content-edit-draft:v1:<ideaId>` — new content title/format and per-idea edit field drafts; restored/discarded/cleared on save/delete.

These keys are device-local only and are not sent to or restored from the server account.

## 8. Build/test/env data flow (offline)

- Vitest runs unit, helper, config, and route-handler tests in Node with mocked auth/Prisma/env modules; no database or network is required. Current suite: 26 files / 225 tests, covering focus timer state/restore, drafts parsing, transitions (task/content/plan/learning), weekly review boundaries, URL safety + host labels, project-aware capture/category defaults, plan date-key/guardrail helpers, area guards, and plan/learning/project/journal CRUD route behavior (incl. plan resource links).
- CI installs dependencies, runs `npm run db:generate`, typechecks, lints, tests, and builds without provisioning PostgreSQL or setting env vars.
- `src/instrumentation.ts` validates env at Node server startup and exits on invalid config, but skips validation during `NEXT_PHASE === "phase-production-build"` and for non-Node runtimes, so `next build` completes offline. Better Auth still initializes during build and logs default-secret/base-URL warnings when env vars are absent.
- Locally, all five migrations and idempotent seed were run against local PostgreSQL (dev DB and fresh temporary DB); the deploy workflow runs `prisma migrate deploy` (`npm run db:deploy`) with the `DATABASE_URL` secret after CI succeeds on `main`, before deploying to Vercel; the workflow path itself has not been executed on GitHub in this environment.
