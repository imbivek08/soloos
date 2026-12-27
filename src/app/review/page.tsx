import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clapperboard,
  Clock3,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  PenLine,
  Target,
  User
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/auth-server";
import {
  JOURNAL_CATEGORIES,
  JOURNAL_CATEGORY_META,
  PLAN_AREAS,
  PLAN_AREA_META,
  type JournalCategory,
  type PlanArea
} from "@/lib/areas";
import { localDateKey } from "@/lib/plan";
import { prisma } from "@/lib/prisma";
import { formatWeekRange, getWeekStart } from "@/lib/review";
import { safeHttpUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(value);
}

function sentenceCase(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const areaTone: Record<PlanArea, string> = {
  PERSONAL: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  FREELANCE: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  CONTENT: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300",
  READING: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  WRITING: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300"
};

const journalTone: Record<JournalCategory, string> = {
  BUILD: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  READING: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  WRITING: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300",
  CONTENT: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300"
};

function AreaIcon({ area, size = 11 }: { area: PlanArea; size?: number }) {
  switch (area) {
    case "PERSONAL":
      return <User size={size} />;
    case "FREELANCE":
      return <Briefcase size={size} />;
    case "LEARNING":
      return <GraduationCap size={size} />;
    case "CONTENT":
      return <Clapperboard size={size} />;
    case "READING":
      return <BookOpen size={size} />;
    case "WRITING":
      return <PenLine size={size} />;
  }
}

export default async function WeeklyReviewPage() {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const userId = session.user.id;

  const now = new Date();
  const weekStart = getWeekStart(now);
  const weekStartKey = localDateKey(weekStart);
  const todayKey = localDateKey(now);

  const [
    completedTasks,
    publishedIdeas,
    weekSessions,
    weekPlanItems,
    completedLearning,
    openTaskCount,
    unpublishedIdeaCount,
    openLearningCount,
    openPlanCount
  ] = await Promise.all([
    prisma.task.findMany({
      where: { userId, completedAt: { gte: weekStart } },
      include: { project: true },
      orderBy: { completedAt: "desc" }
    }),
    prisma.contentIdea.findMany({
      where: { userId, publishedAt: { gte: weekStart } },
      orderBy: { publishedAt: "desc" }
    }),
    prisma.workSession.findMany({
      where: { userId, startedAt: { gte: weekStart } },
      include: { project: true },
      orderBy: { startedAt: "desc" }
    }),
    prisma.dailyPlanItem.findMany({
      where: { userId, date: { gte: weekStartKey, lte: todayKey } },
      include: { project: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }]
    }),
    prisma.learningItem.findMany({
      where: { userId, completedAt: { gte: weekStart } },
      orderBy: { completedAt: "desc" }
    }),
    prisma.task.count({ where: { userId, status: { not: "DONE" } } }),
    prisma.contentIdea.count({ where: { userId, status: { not: "PUBLISHED" } } }),
    prisma.learningItem.count({ where: { userId, status: { not: "COMPLETED" } } }),
    prisma.dailyPlanItem.count({ where: { userId, date: todayKey, status: { not: "DONE" } } })
  ]);

  const focusMinutes = weekSessions.reduce((total, item) => total + (item.durationMin ?? 0), 0);
  const weekLabel = formatWeekRange(weekStart, now);
  const donePlanCount = weekPlanItems.filter(item => item.status === "DONE").length;
  const areaBreakdown = PLAN_AREAS.map(area => {
    const items = weekPlanItems.filter(item => item.area === area);
    return {
      area,
      total: items.length,
      done: items.filter(item => item.status === "DONE").length
    };
  });
  const sessionCategoryCounts = JOURNAL_CATEGORIES.map(category => ({
    category,
    count: weekSessions.filter(item => item.category === category).length
  }));

  const metrics = [
    {
      label: "Work sessions",
      value: weekSessions.length,
      note: focusMinutes > 0 ? `${focusMinutes} focus min logged` : "No focus minutes logged",
      icon: <Activity size={18} />,
      iconClass: "bg-emerald-400/10 text-emerald-300"
    },
    {
      label: "Tasks completed",
      value: completedTasks.length,
      note: "Marked done this week",
      icon: <CheckCircle2 size={18} />,
      iconClass: "bg-sky-400/10 text-sky-300"
    },
    {
      label: "Content published",
      value: publishedIdeas.length,
      note: "Moved to published this week",
      icon: <Clapperboard size={18} />,
      iconClass: "bg-fuchsia-400/10 text-fuchsia-300"
    },
    {
      label: "Plan blocks done",
      value: donePlanCount,
      note: weekPlanItems.length > 0 ? `${weekPlanItems.length} planned this week` : "Nothing planned yet",
      icon: <ListChecks size={18} />,
      iconClass: "bg-violet-400/10 text-violet-300"
    }
  ];

  return (
    <AppShell user={{ name: session.user.name, email: session.user.email }}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Review</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Weekly review</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Look at what actually shipped this week, then choose the next small step with a clear head.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <CalendarCheck size={14} className="text-violet-300" />
            {weekLabel}
          </div>
        </header>

        <div className="animate-solo-rise grid gap-3 sm:grid-cols-2 xl:grid-cols-4" style={{ animationDelay: "60ms" }}>
          {metrics.map(metric => (
            <div
              key={metric.label}
              className="rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs font-medium text-slate-500">{metric.label}</div>
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${metric.iconClass}`}>
                  {metric.icon}
                </div>
              </div>
              <div className="mt-5 text-3xl font-semibold tracking-tight text-white">
                {String(metric.value).padStart(2, "0")}
              </div>
              <div className="mt-1 text-xs text-slate-500">{metric.note}</div>
            </div>
          ))}
        </div>

        <section
          className="animate-solo-rise rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/[0.09] via-[#0d111a] to-sky-500/[0.05] p-5 sm:p-6"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Still in motion</h2>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Not everything needs to finish this week. Pick one open item to carry forward.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/20 bg-sky-400/10 px-3 py-1.5 text-sky-200 transition-colors hover:bg-sky-400/15"
              >
                <Target size={13} /> {openTaskCount} open {openTaskCount === 1 ? "task" : "tasks"}
                <ArrowRight size={12} />
              </Link>
              <Link
                href="/content"
                className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/20 bg-fuchsia-400/10 px-3 py-1.5 text-fuchsia-200 transition-colors hover:bg-fuchsia-400/15"
              >
                <Clapperboard size={13} /> {unpublishedIdeaCount} in the pipeline
                <ArrowRight size={12} />
              </Link>
              <Link
                href="/plan"
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1.5 text-violet-200 transition-colors hover:bg-violet-400/15"
              >
                <ListChecks size={13} /> {openPlanCount} plan {openPlanCount === 1 ? "block" : "blocks"} left today
                <ArrowRight size={12} />
              </Link>
              <Link
                href="/plan"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-200 transition-colors hover:bg-emerald-400/15"
              >
                <GraduationCap size={13} /> {openLearningCount} learning in motion
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Shipped this week"
            subtitle="Tasks marked done"
            icon={<CheckCircle2 size={15} />}
            link={{ href: "/tasks", label: "Open tasks" }}
            delay={140}
          >
            {completedTasks.length ? (
              <div className="space-y-2">
                {completedTasks.map(task => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="break-words text-sm font-medium text-slate-100">{task.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <FolderKanban size={11} /> {task.project.name}
                        </span>
                        {task.completedAt && (
                          <>
                            <span className="text-slate-700">·</span>
                            <span>{formatDate(task.completedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      Done
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                icon={<CheckCircle2 size={18} />}
                title="No tasks marked done yet"
                note="Move a task to Done when it ships, or pick one small finish line for the week."
                action={{ href: "/tasks", label: "Open tasks" }}
              />
            )}
          </Panel>

          <Panel
            title="Published this week"
            subtitle="Content moved live"
            icon={<Clapperboard size={15} />}
            link={{ href: "/content", label: "Open studio" }}
            delay={170}
          >
            {publishedIdeas.length ? (
              <div className="space-y-2">
                {publishedIdeas.map(idea => {
                  const href = safeHttpUrl(idea.publishedUrl);
                  return (
                    <div
                      key={idea.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="break-words text-sm font-medium text-slate-100">{idea.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="rounded-full bg-white/[0.04] px-2 py-0.5">
                            {sentenceCase(idea.format)}
                          </span>
                          {idea.publishedAt && (
                            <>
                              <span className="text-slate-700">·</span>
                              <span>{formatDate(idea.publishedAt)}</span>
                            </>
                          )}
                          {href && (
                            <>
                              <span className="text-slate-700">·</span>
                              <a
                                href={href}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 text-violet-300 transition-colors hover:text-violet-200"
                              >
                                View piece <ExternalLink size={11} />
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                        Published
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty
                icon={<Clapperboard size={18} />}
                title="Nothing published yet"
                note="When a piece goes live, move it to Published so it is counted here."
                action={{ href: "/content", label: "Open studio" }}
              />
            )}
          </Panel>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Life areas this week"
            subtitle="Plan blocks and journal sessions across every area"
            icon={<Layers size={15} />}
            link={{ href: "/plan", label: "Open plan" }}
            delay={185}
          >
            {weekPlanItems.length > 0 || weekSessions.length > 0 ? (
              <div className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  {areaBreakdown.map(({ area, total, done }) => (
                    <div
                      key={area}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${areaTone[area]}`}
                        >
                          <AreaIcon area={area} size={10} />
                          {PLAN_AREA_META[area].shortLabel}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {total > 0 ? `${done}/${total} done` : "Not planned"}
                        </span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-emerald-400/70"
                          style={{ width: `${total > 0 ? Math.round((done / total) * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600">
                    Journal sessions by area
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sessionCategoryCounts.map(({ category, count }) => (
                      <span
                        key={category}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${journalTone[category]}`}
                      >
                        {JOURNAL_CATEGORY_META[category].label} · {count}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Empty
                icon={<Layers size={18} />}
                title="No life areas tracked this week"
                note="Plan daily blocks or log a work session and each area will show up here."
                action={{ href: "/plan", label: "Open plan" }}
              />
            )}
          </Panel>

          <Panel
            title="Learning this week"
            subtitle={
              openLearningCount > 0
                ? `${openLearningCount} still in motion - keep it next to project work`
                : "Study goals completed and carried forward"
            }
            icon={<GraduationCap size={15} />}
            link={{ href: "/plan", label: "Open learning" }}
            delay={195}
          >
            {completedLearning.length ? (
              <div className="space-y-2">
                {completedLearning.map(item => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="break-words text-sm font-medium text-slate-100">{item.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        {item.completedAt && <span>{formatDate(item.completedAt)}</span>}
                        {item.nextAction && (
                          <>
                            <span className="text-slate-700">·</span>
                            <span className="break-words">Next: {item.nextAction}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      Completed
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                icon={<GraduationCap size={18} />}
                title="No learning items completed this week"
                note="Mark a topic completed when it is enough for now, or add one small next action to an open item."
                action={{ href: "/plan", label: "Open learning" }}
              />
            )}
          </Panel>
        </div>

        <Panel
          title="Work sessions this week"
          subtitle="Where the time and thinking went"
          icon={<BookOpen size={15} />}
          link={{ href: "/journal", label: "Open journal" }}
          delay={200}
        >
          {weekSessions.length ? (
            <div className="space-y-3">
              {weekSessions.map(item => (
                <article
                  key={item.id}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarCheck size={12} /> {formatDate(item.startedAt)}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        journalTone[item.category]
                      }`}
                    >
                      {JOURNAL_CATEGORY_META[item.category].label}
                    </span>
                    {item.project && (
                      <span className="rounded-full bg-sky-400/10 px-2 py-0.5 text-sky-300">
                        {item.project.name}
                      </span>
                    )}
                    {item.durationMin && (
                      <span className="inline-flex items-center gap-1">
                        <Clock3 size={12} /> {item.durationMin} min
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 break-words text-sm font-medium text-slate-100">{item.summary}</h3>
                  {item.details && (
                    <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap text-xs leading-5 text-slate-500">
                      {item.details}
                    </p>
                  )}
                  {item.learnings && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-400/10 bg-emerald-400/[0.04] px-2.5 py-2 text-[11px] leading-5 text-slate-400">
                      <Lightbulb size={12} className="mt-0.5 shrink-0 text-emerald-300" />
                      <span className="break-words">{item.learnings}</span>
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty
              icon={<BookOpen size={18} />}
              title="No work sessions logged this week"
              note="Start a focus timer or write a quick session so next week's review has material."
              action={{ href: "/journal", label: "Open journal" }}
            />
          )}
        </Panel>
      </div>
    </AppShell>
  );
}

function Panel({
  title,
  subtitle,
  icon,
  link,
  delay = 0,
  children
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  link: { href: string; label: string };
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/10 text-violet-300">
            {icon}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>
        <Link
          href={link.href}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/10 hover:text-violet-200"
        >
          {link.label}
          <ArrowRight size={13} />
        </Link>
      </div>
      {children}
    </section>
  );
}

function Empty({
  icon,
  title,
  note,
  action
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  action: { href: string; label: string };
}) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
      <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-white/[0.04] text-slate-500">
        {icon}
      </div>
      <p className="mt-3 text-sm font-medium text-slate-200">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">{note}</p>
      <Link
        href={action.href}
        className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
      >
        {action.label} <ArrowRight size={12} />
      </Link>
    </div>
  );
}
