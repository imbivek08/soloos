import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clapperboard,
  Code2,
  ExternalLink,
  GraduationCap,
  ListChecks,
  PenLine,
  Sparkles,
  Target,
  User
} from "lucide-react";
import { LocalWeatherCard } from "@/components/local-weather-card";
import {
  LEARNING_STATUS_META,
  PLAN_AREA_META,
  PROJECT_KIND_META,
  type LearningStatus,
  type PlanArea,
  type ProjectKind
} from "@/lib/areas";
import { needsProjectBlock } from "@/lib/plan";
import { safeHttpUrl, urlHostLabel } from "@/lib/url";

type Project = {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  kind: ProjectKind;
  clientName?: string | null;
  taskCount: number;
};
type Task = { id: string; title: string; status: string; priority: number; project: string };
type Session = { id: string; summary: string; project: string; date: string };
type Idea = { id: string; title: string; format: string; status: string };
type PlanItem = {
  id: string;
  title: string;
  area: PlanArea;
  status: "TODO" | "DONE";
  resourceUrl?: string | null;
  project?: { id: string; name: string; kind: ProjectKind } | null;
};
type OpenLearning = {
  id: string;
  title: string;
  status: LearningStatus;
  nextAction?: string | null;
};
type DashboardStats = {
  projects: number;
  openTasks: number;
  inProgress: number;
  workSessions: number;
  contentIdeas: number;
};
type TodaySummary = { sessions: number; tasksDone: number; ideas: number };

const areaTone: Record<PlanArea, string> = {
  PERSONAL: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  FREELANCE: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  CONTENT: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300",
  READING: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  WRITING: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300"
};

const kindTone: Record<ProjectKind, string> = {
  PERSONAL: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  FREELANCE: "border-amber-400/20 bg-amber-400/10 text-amber-300"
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

function labelize(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function taskStatusClass(status: string) {
  if (status === "IN_PROGRESS") return "border-sky-400/20 bg-sky-400/10 text-sky-300";
  if (status === "DONE") return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
  return "border-white/10 bg-white/[0.04] text-slate-400";
}

export function Dashboard({
  name,
  projects,
  tasks,
  sessions,
  ideas,
  planItems,
  openLearning,
  learningOpenCount,
  stats,
  today
}: {
  name: string;
  projects: Project[];
  tasks: Task[];
  sessions: Session[];
  ideas: Idea[];
  planItems: PlanItem[];
  openLearning: OpenLearning[];
  learningOpenCount: number;
  stats: DashboardStats;
  today: TodaySummary;
}) {
  const firstName = name.trim().split(/\s+/)[0] || "builder";
  const todayLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  const sortedPlanItems = [...planItems].sort(
    (first, second) => Number(first.status === "DONE") - Number(second.status === "DONE")
  );
  const donePlanCount = planItems.filter(item => item.status === "DONE").length;
  const projectBlockNeeded = needsProjectBlock(planItems.map(item => item.area));
  const onboardingSteps = [
    {
      href: "/projects",
      step: "01",
      title: "Create a project",
      note: "Give the work a home.",
      done: stats.projects > 0
    },
    {
      href: "/journal",
      step: "02",
      title: "Log a session",
      note: "Capture what moved forward.",
      done: stats.workSessions > 0 || stats.openTasks > 0 || today.tasksDone > 0
    },
    {
      href: "/content",
      step: "03",
      title: "Shape an idea",
      note: "Turn a note into content.",
      done: stats.contentIdeas > 0
    }
  ];
  const showOnboarding = onboardingSteps.some(step => !step.done);

  const statCards = [
    {
      label: "Projects",
      value: stats.projects,
      note: "Total workspaces",
      icon: <Code2 size={18} />,
      iconClass: "bg-violet-500/10 text-violet-300"
    },
    {
      label: "Open tasks",
      value: stats.openTasks,
      note: `${stats.inProgress} currently in progress`,
      icon: <Target size={18} />,
      iconClass: "bg-sky-400/10 text-sky-300"
    },
    {
      label: "Work sessions",
      value: stats.workSessions,
      note: "Total development logs",
      icon: <Activity size={18} />,
      iconClass: "bg-emerald-400/10 text-emerald-300"
    },
    {
      label: "Content ideas",
      value: stats.contentIdeas,
      note: "Ideas through publishing",
      icon: <Clapperboard size={18} />,
      iconClass: "bg-fuchsia-400/10 text-fuchsia-300"
    }
  ];

  return (
    <div className="space-y-8">
      <header className="animate-solo-rise flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {todayLabel}
            </span>
            <span>Personal workspace</span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Good to see you, {firstName}
            <span className="text-violet-400">.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Make something useful. Capture what you learn. Share the process.
          </p>
        </div>
        <div className="w-full xl:w-[360px]">
          <LocalWeatherCard compact />
        </div>
      </header>

      {showOnboarding && <GettingStarted steps={onboardingSteps} />}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat, index) => (
          <div
            key={stat.label}
            className="solo-card animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs font-medium text-slate-500">{stat.label}</div>
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${stat.iconClass}`}>{stat.icon}</div>
            </div>
            <div className="mt-5 text-3xl font-semibold tracking-tight text-white">{String(stat.value).padStart(2, "0")}</div>
            <div className="mt-1 text-xs text-slate-500">{stat.note}</div>
          </div>
        ))}
      </div>

      <section
        className="animate-solo-rise flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:flex-row sm:items-center sm:justify-between"
        style={{ animationDelay: "80ms" }}
      >
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Today at a glance</div>
          <h2 className="mt-1 text-sm font-semibold text-slate-100">A quiet check-in on your momentum</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/10 px-3 py-1.5 text-emerald-200">
            <Activity size={13} /> {today.sessions} {today.sessions === 1 ? "session" : "sessions"} logged
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/15 bg-sky-400/10 px-3 py-1.5 text-sky-200">
            <Target size={13} /> {today.tasksDone} {today.tasksDone === 1 ? "task" : "tasks"} done
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/15 bg-fuchsia-400/10 px-3 py-1.5 text-fuchsia-200">
            <Clapperboard size={13} /> {today.ideas} {today.ideas === 1 ? "idea" : "ideas"} added
          </span>
          <Link
            href="/plan"
            className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-violet-200 transition-colors hover:border-violet-400/40 hover:bg-violet-500/15"
          >
            <ListChecks size={13} /> {donePlanCount}/{planItems.length} plan blocks done
          </Link>
          <Link
            href="/plan"
            className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/20 bg-fuchsia-500/10 px-3 py-1.5 text-fuchsia-200 transition-colors hover:border-fuchsia-400/40 hover:bg-fuchsia-500/15"
          >
            <GraduationCap size={13} /> {learningOpenCount} learning open
          </Link>
          <Link
            href="/review"
            className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1.5 text-violet-200 transition-colors hover:border-violet-400/45 hover:bg-violet-500/15"
          >
            <CalendarCheck size={13} /> Weekly review <ArrowRight size={12} />
          </Link>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,.9fr)]">
        <div className="space-y-5">
          <Panel
            title="Today's plan"
            subtitle="A block for every area that matters"
            action={{ href: "/plan", label: "Open plan" }}
            delay={100}
          >
            {projectBlockNeeded && (
              <div
                role="status"
                className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-3"
              >
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-xs font-medium text-amber-100">Keep a project block today</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-amber-200/70">
                    You planned learning without a personal or freelance project block. A small
                    build step keeps your own projects moving while you study.
                  </p>
                </div>
              </div>
            )}
            {sortedPlanItems.length ? (
              <div className="space-y-1">
                {sortedPlanItems.map(item => {
                  const done = item.status === "DONE";
                  const resourceHref = safeHttpUrl(item.resourceUrl);
                  const resourceHost = urlHostLabel(item.resourceUrl);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors hover:border-white/[0.06] hover:bg-white/[0.025]"
                    >
                      <span
                        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                          done
                            ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                            : "border-white/15 text-transparent"
                        }`}
                      >
                        <Check size={11} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href="/plan"
                          className={`block break-words text-sm font-medium ${
                            done ? "text-slate-500 line-through" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${areaTone[item.area]}`}
                          >
                            <AreaIcon area={item.area} size={10} />
                            {PLAN_AREA_META[item.area].shortLabel}
                          </span>
                          {item.project && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/10 px-2 py-0.5 text-[10px] text-sky-300">
                              {item.project.kind === "FREELANCE" ? (
                                <Briefcase size={10} />
                              ) : (
                                <User size={10} />
                              )}
                              {item.project.name}
                            </span>
                          )}
                          {resourceHref && (
                            <a
                              href={resourceHref}
                              target="_blank"
                              rel="noreferrer noopener"
                              title={resourceHref}
                              className="inline-flex max-w-full items-center gap-1 rounded-full border border-violet-400/20 bg-violet-400/10 px-2 py-0.5 text-[10px] text-violet-300 transition-colors hover:bg-violet-400/15 hover:text-violet-200"
                            >
                              <ExternalLink size={10} className="shrink-0" />
                              <span className="max-w-[10rem] truncate">
                                {resourceHost ?? "Open link"}
                              </span>
                            </a>
                          )}
                        </div>
                      </div>
                      {done && <span className="shrink-0 text-[10px] text-emerald-300/80">Done</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty text="Nothing planned for today yet. Add a small project block and a learning block in your daily plan." />
            )}
          </Panel>

          <Panel
            title="Today's focus"
            subtitle="A short list beats a perfect plan"
            action={{ href: "/tasks", label: "Manage tasks" }}
            delay={130}
          >
            {tasks.length ? (
              <div className="space-y-1">
                {tasks.map(task => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 rounded-xl border border-transparent px-3 py-3 transition-colors hover:border-white/[0.06] hover:bg-white/[0.025]"
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        task.status === "IN_PROGRESS" ? "bg-sky-400" : "bg-slate-600"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-100">{task.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>{task.project}</span>
                        <span className="text-slate-700">·</span>
                        <span>P{task.priority}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium ${taskStatusClass(task.status)}`}>
                      {labelize(task.status)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty text="No open tasks. Add a small next step to keep momentum." />
            )}
          </Panel>

          <Panel
            title="Your projects"
            subtitle="The things you're bringing into the world"
            action={{ href: "/projects", label: "View all" }}
            delay={170}
          >
            {projects.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {projects.map(project => (
                  <Link
                    key={project.id}
                    href="/projects"
                    className="solo-card block rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"
                  >
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <div
                        className={`grid h-9 w-9 place-items-center rounded-xl ${
                          project.kind === "FREELANCE"
                            ? "bg-amber-400/10 text-amber-300"
                            : "bg-sky-400/10 text-sky-300"
                        }`}
                      >
                        {project.kind === "FREELANCE" ? <Briefcase size={17} /> : <Code2 size={17} />}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${
                          project.status === "ACTIVE"
                            ? "border-emerald-400/15 bg-emerald-400/10 text-emerald-300"
                            : "border-white/10 bg-white/[0.04] text-slate-400"
                        }`}
                      >
                        {project.status}
                      </span>
                    </div>
                    <div className="truncate text-sm font-medium text-slate-100">{project.name}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${kindTone[project.kind]}`}
                      >
                        {project.kind === "FREELANCE" ? <Briefcase size={10} /> : <User size={10} />}
                        {PROJECT_KIND_META[project.kind].label}
                      </span>
                      {project.clientName && (
                        <span className="truncate text-[10px] text-slate-500">{project.clientName}</span>
                      )}
                    </div>
                    {project.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{project.description}</p>
                    )}
                    <div className="mt-3 text-[11px] text-slate-500">{project.taskCount} tasks tracked</div>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty text="Create your first project to give your work a home." />
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel
            title="Content pipeline"
            subtitle="Turn real work into useful content"
            action={{ href: "/content", label: "Open studio" }}
            delay={140}
          >
            {ideas.length ? (
              <div className="space-y-1">
                {ideas.map(idea => (
                  <Link
                    key={idea.id}
                    href="/content"
                    className="group -mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="mt-0.5 rounded-xl bg-fuchsia-400/10 p-2 text-fuchsia-300">
                      <Clapperboard size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm text-slate-100">{idea.title}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {labelize(idea.format)} · {labelize(idea.status)}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={14}
                      className="mt-1 shrink-0 text-slate-600 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <Empty text="Capture an engineering moment and turn it into your next post." />
            )}
          </Panel>

          <Panel
            title="Learning in motion"
            subtitle={
              learningOpenCount > 0
                ? `${learningOpenCount} open ${learningOpenCount === 1 ? "item" : "items"} next to your builds`
                : "Keep study tied to real work"
            }
            action={{ href: "/plan", label: "Manage learning" }}
            delay={185}
          >
            {openLearning.length ? (
              <div className="space-y-1">
                {openLearning.map(item => (
                  <Link
                    key={item.id}
                    href="/plan"
                    className="group -mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="mt-0.5 rounded-xl bg-violet-400/10 p-2 text-violet-300">
                      <GraduationCap size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm text-slate-100">{item.title}</div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {LEARNING_STATUS_META[item.status].label}
                        {item.nextAction ? ` · Next: ${item.nextAction}` : ""}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={14}
                      className="mt-1 shrink-0 text-slate-600 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <Empty text="Add a topic you want to learn and one small next action so studying supports your projects." />
            )}
          </Panel>

          <Panel title="Recent work" subtitle="What moved forward lately" action={{ href: "/journal", label: "Open journal" }} delay={215}>
            {sessions.length ? (
              <div className="space-y-4">
                {sessions.map(session => (
                  <div key={session.id} className="border-l border-violet-400/25 pl-4">
                    <div className="text-sm leading-5 text-slate-100">{session.summary}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <BookOpen size={12} />
                      {session.project} <span className="text-slate-700">·</span> {session.date}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty text="Your development journal will show up here after your first capture." />
            )}
          </Panel>

          <div
            className="solo-card animate-solo-rise rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/[0.12] via-[#0d111a] to-sky-500/[0.06] p-5"
            style={{ animationDelay: "240ms" }}
          >
            <div className="mb-4 flex items-center gap-2 text-sm font-medium text-violet-200">
              <Sparkles size={16} /> The daily loop
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-[10px] text-slate-400">
              {["Build", "Capture", "Create", "Publish"].map((step, index) => (
                <div key={step}>
                  <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-violet-200">
                    {index + 1}
                  </div>
                  {step}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type OnboardingStep = {
  href: string;
  step: string;
  title: string;
  note: string;
  done: boolean;
};

function GettingStarted({ steps }: { steps: OnboardingStep[] }) {
  const completed = steps.filter(step => step.done).length;

  return (
    <section className="animate-solo-rise rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/[0.09] via-[#0d111a] to-sky-500/[0.05] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-200">
          <Sparkles size={18} />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Start with one small loop</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            {completed === 0
              ? "SoloOS works best when capture is easy. Try these three steps to see the whole flow."
              : `${completed} of 3 steps done. Finish the loop to see how work turns into content.`}
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {steps.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="solo-card block rounded-xl border border-white/[0.07] bg-black/15 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold tracking-[0.16em] text-violet-300">{item.step}</div>
              {item.done && <CheckCircle2 size={14} className="text-emerald-300" aria-label="Step complete" />}
            </div>
            <div className={`mt-2 text-sm font-medium ${item.done ? "text-slate-400" : "text-slate-100"}`}>
              {item.title}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{item.done ? "Done" : item.note}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Panel({
  title,
  subtitle,
  action,
  delay = 0,
  children
}: {
  title: string;
  subtitle: string;
  action?: { href: string; label: string };
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        {action && (
          <Link
            href={action.href}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/10 hover:text-violet-200"
          >
            {action.label}
            <ArrowRight size={13} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs leading-5 text-slate-500">
      {text}
    </div>
  );
}
