# SoloOS Product Brief

## Product thesis
Solo builders don't need another place to manage tasks. They need a lightweight operating layer that connects their actual work to the content and public learning that can come from it.

## Audience
Primary: solo developers and technical creators.
Secondary: indie hackers, technical founders, freelancers and people building in public.

## Core loop
Build → Capture → Create → Publish → Reflect.

## Product principles
1. Reduce context switching.
2. Capture first, organize second.
3. The user's real work is the source of truth.
4. AI is an assistant, not an autonomous publisher.
5. Notion is optional and interoperable.
6. Reward meaningful outcomes, not screen time.

## MVP jobs-to-be-done
- When I start my day, show me the few things that matter.
- When I plan my day, let me balance personal projects, freelance work, learning, content, reading, and writing without letting study crowd out project momentum, with a handy link (e.g. an article for reading) attached to each block.
- When I finish a work session, let me capture the useful details quickly.
- When I learn or fix something, help me turn it into a content idea.
- When I prepare content, track it from idea to published.
- When I review my week, show what I shipped and shared.

## Core entities
Implemented: Project, Task, WorkSession, DailyPlanItem, LearningItem, ContentIdea.
Planned/design-only (not in the Prisma schema): IntegrationConnection, SyncEvent, Asset, DailyReview.

## Notion strategy
Notion is optional. Start with explicit import/export and one-way sync for selected databases. Add two-way sync only with per-record external IDs, idempotent webhook processing, conflict policy, and sync audit log.

## AI strategy
Input: selected work session(s), project context, audience, platform, tone and format.
Output: structured draft with hook, body, CTA, source references and claims to verify.
Human must approve and edit before publishing.

## Success metrics
- Time from work session to first content draft.
- Percentage of captured sessions that become useful content.
- Weekly shipped outcomes.
- Weekly published pieces.
- User-reported reduction in context switching.
