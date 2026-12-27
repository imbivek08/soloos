# Roadmap

Current implemented baseline: Daily Driver + Focus & Flow + Life Areas & Daily Plan milestones (Phase 1 slices below); remaining phases are design/roadmap only.

## Phase 0 — Foundation (done)
- Dashboard shell
- Project/task/session/content data model
- Quick capture endpoint
- PostgreSQL + Prisma setup

## Phase 1 — Personal daily driver
- CRUD for projects and tasks
- Work session editor
- Content idea and pipeline management
- Daily plan and end-of-day review
- Seed/demo data and onboarding
- Implemented Focus & Flow slice: focus timer → work session → linked idea, project-aware quick capture, journal search/project filter + local draft autosave, manual weekly review at `/review` with real completion/publish timestamps
- Implemented Life Areas & Daily Plan slice: personal/freelance project kinds + client names, journal categories, daily plan blocks keyed by local date with optional area-aware reference links, learning pipeline, study-without-project guardrail, dashboard today's-plan/learning panels, weekly review area breakdown and learning/plan metrics

## Phase 2 — Integrations
- Notion OAuth and selected database mapping
- Sync status and audit log
- GitHub OAuth/App integration
- Commit/PR/issue activity feed

## Phase 3 — AI workflow
- Provider abstraction
- Generate video script, carousel outline and social post from selected work log
- User tone profiles and reusable templates
- Approval queue

## Phase 4 — Builder CLI
- `solo capture`
- `solo today`
- `solo log`
- Secure device auth and API token management

## Phase 5 — Distribution and analytics
- Calendar integration
- Export/publish adapters where supported
- Content performance import
- Weekly review and progress analytics (manual weekly review shipped in Focus & Flow and expanded with life-area breakdown in Life Areas & Daily Plan; imported performance analytics remain future)
