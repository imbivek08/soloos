# SoloOS

A workspace for solo builders: **Build → Capture → Create → Publish**.

This is the v0.1 starter implementation. It is intentionally small: a local-first dashboard, project/task tracking, development journal, and content pipeline. Notion and GitHub integrations are represented in the architecture and are the next implementation milestone; credentials and OAuth flows should be added before enabling live sync.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Prisma + PostgreSQL
- Human-approved AI content generation (provider adapter to be added)
- Optional developer CLI (planned)

## Run locally
1. Install Node.js 20+ and PostgreSQL 16+.
2. Copy `.env.example` to `.env`, set `DATABASE_URL`, and replace the Better Auth secret.
3. Install dependencies: `npm install`
4. Generate Prisma client: `npx prisma generate`
5. Create database tables: `npx prisma migrate dev --name init`
6. Start: `npm run dev`

## Product principles
- One source of truth for work sessions and content drafts.
- AI suggests; the user approves.
- Never publish automatically in v0.1.
- Notion remains optional; users should not need to migrate.
- Focus on shipped outcomes, not time spent in the app.

## v0.1 workflow
1. Create a project and task.
2. Record a development session and what changed.
3. Turn a useful moment into a content idea.
4. Draft a post/script and move it through the pipeline.
5. Review the daily dashboard.

## Next milestones
- OAuth + two-way Notion sync with conflict handling.
- GitHub app/webhook integration for commits, PRs and issues.
- AI provider adapter that creates drafts from selected journal entries.
- CLI: `solo capture`, `solo today`, `solo log`.
- Calendar and asset-storage integrations.
