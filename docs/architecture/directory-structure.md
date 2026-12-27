# Directory Structure

```
soloos/
├── .env.example                  # Required env var template (DATABASE_URL, BETTER_AUTH_*; seed overrides optional)
├── .eslintrc.json                # ESLint: extends next/core-web-vitals
├── .eslintignore                 # Ignores .next, node_modules, next-env.d.ts
├── .gitignore                    # Ignores node_modules, .next, *.tsbuildinfo, .env*
├── .github/
│   └── workflows/
│       ├── ci.yml                # Node 22 CI: db:generate, typecheck, lint, test, build, artifact upload
│       └── deploy.yml            # CI-gated Vercel deploy on main push; runs db:deploy first
├── AGENTS.md                     # Agent/engineering guardrails, commands, conventions, warnings
├── CI_IMPLEMENTATION_PLAN.md     # Historical/planning doc for CI setup (may drift from current config)
├── README.md                     # Local setup, seed, capabilities, principles, deployment, status
├── next.config.ts                # Empty Next.js config
├── next-env.d.ts                 # Generated Next.js types (ignored by ESLint)
├── package.json                  # Scripts, Prisma seed config, dependencies
├── package-lock.json             # npm lockfile (use npm ci in CI)
├── postcss.config.mjs            # Tailwind v4 PostCSS plugin
├── tsconfig.json                 # Strict TS, bundler resolution, `@/*` -> `src/*`, no emit
├── vitest.config.mts             # Vitest: node env, globals, tsconfig paths
├── docs/
│   ├── PRODUCT.md                # Product brief, entities, principles, success metrics
│   ├── ROADMAP.md                # Phased roadmap
│   ├── INTEGRATIONS.md           # Design notes for future Notion/GitHub/AI integrations
│   ├── architecture/             # Architecture documentation
│   │   ├── overview.md
│   │   ├── system-design.md
│   │   ├── directory-structure.md
│   │   ├── data-flow.md
│   │   └── integrations.md
│   ├── development/              # Development documentation
│   │   ├── setup.md
│   │   ├── testing.md
│   │   └── conventions.md
│   └── planning/
│       └── next-features.md      # Life Areas & Daily Plan + Focus & Flow + Daily Driver status, next milestones, planning checklist
├── prisma/
│   ├── schema.prisma             # All models and enums
│   ├── seed.mjs                  # Idempotent demo user/workspace seed (Node ESM)
│   └── migrations/
│       ├── migration_lock.toml   # PostgreSQL provider lock
│       ├── 20261222000000_init/
│       │   └── migration.sql     # Initial schema SQL (tables, enums, FKs, indexes)
│       ├── 20261226000000_focus_and_flow/
│       │   └── migration.sql     # Task.completedAt, ContentIdea.publishedAt/publishedUrl
│       ├── 20261226000001_backfill_content_timestamps/
│       │   └── migration.sql     # Backfill timestamps from updatedAt for existing DONE/PUBLISHED rows
│       ├── 20261226053010_life_areas_and_plan/
│       │   └── migration.sql     # Project kind/clientName, journal category, DailyPlanItem, LearningItem
│       └── 20261227021422_plan_item_resource_url/
│           └── migration.sql     # Optional DailyPlanItem.resourceUrl (article/reference links)
└── src/
    ├── instrumentation.ts        # Node startup env validation (skips build/edge)
    ├── instrumentation.test.ts   # Tests for instrumentation register()
    ├── app/                      # Next.js App Router
    │   ├── layout.tsx            # Root HTML layout and metadata
    │   ├── globals.css           # Tailwind import, base styles, animations/reduced motion
    │   ├── not-found.tsx         # 404 page (styled)
    │   ├── page.tsx              # Server dashboard: auth gate, preview lists + accurate counts/today summary + today's plan/learning
    │   ├── plan/page.tsx         # Client daily plan (six areas, date nav, area-aware links) + learning pipeline + guardrail + project pulse
    │   ├── review/page.tsx       # Server weekly review: Monday-to-now sessions/tasks/published/plan/learning/area breakdown
    │   ├── projects/page.tsx     # Client projects create/edit (kind/clientName)/archive/filter/search/delete in AppShell
    │   ├── tasks/page.tsx        # Client task board with create/edit/status/filter/search/delete
    │   ├── journal/page.tsx      # Client work-session capture/edit (incl. category)/convert-to-idea/delete + filter/drafts
    │   ├── content/page.tsx      # Client content studio with create/edit/status/filter/search/delete + drafts/publishedUrl
    │   ├── sign-in/page.tsx      # Better Auth email sign-in in AuthLayout
    │   ├── sign-up/page.tsx      # Better Auth registration in AuthLayout
    │   └── api/                  # Route Handlers (HTTP API)
    │       ├── auth/[...all]/route.ts           # Better Auth catch-all
    │       ├── auth/[...all]/route.test.ts      # Handler mounting test
    │       ├── capture/route.ts                 # Quick capture (custom try/catch)
    │       ├── capture/route.test.ts
    │       ├── projects/route.ts                # GET (counts/pagination)/POST projects (kind, clientName)
    │       ├── projects/route.test.ts
    │       ├── projects/[projectId]/route.ts    # PATCH/DELETE project (kind, nullable clientName)
    │       ├── projects/[projectId]/route.test.ts
    │       ├── tasks/route.ts                   # GET (status filter/pagination)/POST tasks
    │       ├── tasks/route.test.ts
    │       ├── tasks/[taskId]/route.ts          # PATCH/DELETE task
    │       ├── tasks/[taskId]/route.test.ts
    │       ├── sessions/route.ts                # GET (pagination)/POST work sessions (category)
    │       ├── sessions/route.test.ts
    │       ├── sessions/[sessionId]/route.ts    # PATCH/DELETE work session (category)
    │       ├── sessions/[sessionId]/route.test.ts
    │       ├── plan/route.ts                    # GET (date/before/status filters, pagination)/POST plan blocks (resourceUrl validation)
    │       ├── plan/route.test.ts
    │       ├── plan/[planItemId]/route.ts       # PATCH/DELETE plan block (completedAt transitions, project ownership, nullable resourceUrl)
    │       ├── plan/[planItemId]/route.test.ts
    │       ├── learning/route.ts                # GET (pagination)/POST learning items (resourceUrl validation)
    │       ├── learning/route.test.ts
    │       ├── learning/[learningId]/route.ts   # PATCH/DELETE learning item (nullable clears, completedAt transitions)
    │       ├── learning/[learningId]/route.test.ts
    │       ├── content/route.ts                 # GET (pagination)/POST content ideas
    │       ├── content/route.test.ts
    │       ├── content/[contentId]/route.ts     # PATCH/DELETE content idea
    │       └── content/[contentId]/route.test.ts
    ├── components/
    │   ├── app-shell.tsx         # Client shell: nav incl. /plan + /review (7-item mobile), focus timer, project-aware capture, toast
    │   ├── auth-layout.tsx       # Split-panel wrapper for sign-in/sign-up
    │   ├── confirm-dialog.tsx    # Shared delete confirmation modal with pending/error states
    │   ├── dashboard.tsx         # Server dashboard panels, stats, today summary, today's plan/learning + guardrail + link chips
    │   ├── focus-timer.tsx       # Focus timer hook, trigger, shared-Modal dialog (timer → session → idea)
    │   ├── local-weather-card.tsx# Client weather/time widget (external APIs)
    │   ├── modal.tsx             # Shared focus-trapped dialog (optional focusKey, Escape/overlay, restore)
    │   ├── profile-menu.tsx      # User menu + sign out (placement/align props)
    │   └── toast.tsx             # useToast hook + status toast
    └── lib/
        ├── api.ts                # jsonError, withRouteErrorHandling, parsePagination
        ├── api.test.ts
        ├── areas.ts              # ProjectKind/JournalCategory/PlanArea/LearningStatus enums, meta, guards
        ├── auth.ts               # Better Auth server config
        ├── auth-client.ts        # Better Auth React client
        ├── auth-config.test.ts   # Better Auth config test
        ├── auth-server.ts        # requireSession() helper
        ├── auth.test.ts          # Tests for requireSession
        ├── capture.ts            # Zod quick-capture schema (optional projectId)
        ├── capture.test.ts       # Tests for capture schema
        ├── drafts.ts             # Defensive localStorage draft parse/save/clear helpers
        ├── drafts.test.ts
        ├── env.ts                # Zod env schema + getEnv/parseEnv/formatEnvIssues
        ├── env.test.ts
        ├── focus-timer.ts        # Pure focus timer state helpers + defensive deserialize
        ├── focus-timer.test.ts
        ├── plan.ts               # Local date-key helpers + needsProjectBlock guardrail
        ├── plan.test.ts          # Date-key/guardrail/area-guard tests
        ├── prisma.ts             # PrismaClient singleton
        ├── review.ts             # Local Monday week start/range formatting for /review
        ├── review.test.ts
        ├── storage.ts            # Best-effort localStorage read/write/remove
        ├── transitions.ts        # resolveCompletedAt/resolvePublishedAt/resolvePlanCompletedAt/resolveLearningCompletedAt rules
        ├── transitions.test.ts
        ├── url.ts                # isHttpUrl / safeHttpUrl guards + urlHostLabel
        └── url.test.ts
```

## Notes

- Tests are colocated next to the code they test (`*.test.ts`) and discovered by Vitest; current suite is 26 files / 225 tests.
- There is no `src/middleware.ts`, no `public/` assets directory, no `.github` PR/issue templates, and no Docker/infrastructure directory.
- Component files use kebab-case; app route folders use Next.js route names (`plan`, `projects`, `tasks`, `journal`, `content`, `review`).
- `tsconfig.tsbuildinfo` and `.next/` are local build artifacts (gitignored).
- Path alias: `@/...` resolves to `src/...` in both TypeScript and Vitest.
- `prisma/seed.mjs` is skipped by normal builds; run with `npm run db:seed` against a migrated database. Generated Prisma client output remains the default (`node_modules/.prisma/client`).
