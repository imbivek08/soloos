import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, BookOpen, CalendarCheck, CheckCircle2, Clapperboard, Code2, Sparkles, Target } from "lucide-react";
import { LocalWeatherCard } from "@/components/local-weather-card";

type Project = { id: string; name: string; description?: string | null; status: string; taskCount: number };
type Task = { id: string; title: string; status: string; priority: number; project: string };
type Session = { id: string; summary: string; project: string; date: string };
type Idea = { id: string; title: string; format: string; status: string };
type DashboardStats = {
  projects: number;
  openTasks: number;
  inProgress: number;
  workSessions: number;
  contentIdeas: number;
};
type TodaySummary = { sessions: number; tasksDone: number; ideas: number };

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
  stats,
  today
}: {
  name: string;
  projects: Project[];
  tasks: Task[];
  sessions: Session[];
  ideas: Idea[];
  stats: DashboardStats;
  today: TodaySummary;
}) {
  const firstName = name.trim().split(/\s+/)[0] || "builder";
  const todayLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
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
            title="Today's focus"
            subtitle="A short list beats a perfect plan"
            action={{ href: "/tasks", label: "Manage tasks" }}
            delay={120}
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
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-400/10 text-sky-300">
                        <Code2 size={17} />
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
                    {project.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{project.description}</p>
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

          <Panel title="Recent work" subtitle="What moved forward lately" action={{ href: "/journal", label: "Open journal" }} delay={200}>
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
