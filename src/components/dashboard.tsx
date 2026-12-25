 "use client";

import { useState } from "react";
import { Activity, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Circle, Clapperboard, Code2, Command, Plus, Sparkles, Target, X } from "lucide-react";
import { LocalWeatherCard } from "@/components/local-weather-card";
import { ProfileMenu } from "@/components/profile-menu";

type Project = { id: string; name: string; status: string; taskCount: number };
type Task = { id: string; title: string; status: string; priority: number; project: string };
type Session = { id: string; summary: string; project: string; date: string };
type Idea = { id: string; title: string; format: string; status: string };

export function Dashboard({ name, email, projects, tasks, sessions, ideas }: { name: string; email: string; projects: Project[]; tasks: Task[]; sessions: Session[]; ideas: Idea[] }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [showCapture, setShowCapture] = useState(false);
  const [capture, setCapture] = useState("");
  const [kind, setKind] = useState("WORK_NOTE");
  const [message, setMessage] = useState("");

  async function submitCapture() {
    if (!capture.trim()) return;
    const res = await fetch("/api/capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: capture, kind }) });
    if (res.ok) { setMessage("Captured. It is now in your workspace."); setCapture(""); setShowCapture(false); location.reload(); }
    else setMessage("Could not save this capture. Please try again.");
  }

  const done = tasks.filter(t => t.status === "DONE").length;
  const inProgress = tasks.filter(t => t.status === "IN_PROGRESS").length;

  return <main className="min-h-screen">
    <aside className={`fixed left-0 top-0 z-20 hidden h-screen border-r border-white/8 bg-[#0c0f16] py-6 transition-[width,padding] duration-200 lg:block ${sidebarCollapsed ? "w-20 px-2" : "w-64 px-5"}`}>
      <div className={`mb-8 flex ${sidebarCollapsed ? "flex-col items-center gap-2" : "items-center justify-between gap-2"}`}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500 text-white"><Command size={19}/></div>
          {!sidebarCollapsed && <div className="min-w-0"><div className="font-semibold tracking-tight">SoloOS</div><div className="truncate text-[10px] text-slate-500">BUILDER WORKSPACE</div></div>}
        </div>
        <button onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-white/5 hover:text-slate-200">
          {sidebarCollapsed ? <ChevronRight size={16}/> : <ChevronLeft size={16}/>}
        </button>
      </div>
      {!sidebarCollapsed && <div className="mb-3 px-3 text-[10px] font-semibold tracking-[.18em] text-slate-600">WORKSPACE</div>}
      <nav className="space-y-1 text-sm">
        <a title="Overview" aria-label="Overview" className={`flex items-center rounded-xl bg-violet-500/12 py-2.5 text-violet-300 ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}><Target size={17}/>{!sidebarCollapsed && "Overview"}</a>
        <a href="/projects" title="Projects" aria-label="Projects" className={`flex items-center rounded-xl py-2.5 text-slate-400 hover:bg-white/5 ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}><Code2 size={17}/>{!sidebarCollapsed && "Projects"}</a>
        <a href="/tasks" title="Tasks" aria-label="Tasks" className={`flex items-center rounded-xl py-2.5 text-slate-400 hover:bg-white/5 ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}><Target size={17}/>{!sidebarCollapsed && "Tasks"}</a>
        <a href="/content" title="Content studio" aria-label="Content studio" className={`flex items-center rounded-xl py-2.5 text-slate-400 hover:bg-white/5 ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}><Clapperboard size={17}/>{!sidebarCollapsed && "Content studio"}</a>
        <a href="/journal" title="Dev journal" aria-label="Dev journal" className={`flex items-center rounded-xl py-2.5 text-slate-400 hover:bg-white/5 ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}><BookOpen size={17}/>{!sidebarCollapsed && "Dev journal"}</a>
      </nav>
      {!sidebarCollapsed && <div className="mt-8 rounded-2xl border border-white/8 bg-white/[.03] p-4"><div className="mb-2 flex items-center gap-2 text-xs text-violet-300"><Sparkles size={14}/> THE PRINCIPLE</div><p className="text-xs leading-5 text-slate-400">Your work is the source. Content is a by-product of meaningful progress.</p></div>}
      <ProfileMenu name={name} email={email} compact={sidebarCollapsed} alignLeft={sidebarCollapsed} className={`absolute bottom-5 ${sidebarCollapsed ? "left-2" : "left-4 right-4"}`} />
    </aside>

    <section className={`mx-auto max-w-7xl px-5 py-7 transition-[margin] duration-200 lg:px-10 ${sidebarCollapsed ? "lg:ml-20" : "lg:ml-64"}`}>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-5">
        <div><div className="mb-2 text-xs text-slate-500">YOUR NEXT BUILDING DAY</div><h1 className="text-3xl font-semibold tracking-tight">Good to see you, {name.trim().split(/\s+/)[0]}<span className="text-violet-400">.</span></h1><p className="mt-2 text-sm text-slate-400">Make something useful. Capture what you learn. Share the process.</p></div>
        <div className="ml-auto flex w-full items-start justify-end gap-2 sm:w-[360px]">
          <LocalWeatherCard compact />
          <ProfileMenu name={name} email={email} compact className="shrink-0 lg:hidden" />
        </div>
      </header>

      {message && <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{message}</div>}

      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active projects" value={projects.length.toString().padStart(2,"0")} note="Keep the scope intentional" icon={<Code2 size={17}/>} />
        <Stat label="Open tasks" value={tasks.length.toString().padStart(2,"0")} note={`${inProgress} currently in progress`} icon={<Target size={17}/>} />
        <Stat label="Work sessions" value={sessions.length.toString().padStart(2,"0")} note="Recent development logs" icon={<Activity size={17}/>} />
        <Stat label="Content pieces" value={ideas.length.toString().padStart(2,"0")} note="Ideas through publishing" icon={<Clapperboard size={17}/>} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
        <div className="space-y-5">
          <Panel id="projects" title="Your projects" subtitle="The things you're bringing into the world" action="View all">
            {projects.length ? <div className="grid gap-3 sm:grid-cols-2">{projects.map(p => <div key={p.id} className="rounded-xl border border-white/8 bg-white/[.025] p-4"><div className="mb-5 flex items-center justify-between"><div className="grid h-9 w-9 place-items-center rounded-lg bg-sky-400/10 text-sky-300"><Code2 size={17}/></div><span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] text-emerald-300">{p.status}</span></div><div className="font-medium">{p.name}</div><div className="mt-1 text-xs text-slate-500">{p.taskCount} tasks tracked</div></div>)}</div> : <Empty text="Create your first project to give your work a home."/>}
          </Panel>
          <Panel title="Today's focus" subtitle="A short list beats a perfect plan">
            {tasks.length ? <div className="space-y-1">{tasks.map(t => <div key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-white/[.03]"><Circle size={17} className="text-slate-600"/><div className="min-w-0 flex-1"><div className="truncate text-sm">{t.title}</div><div className="mt-1 text-xs text-slate-500">{t.project}</div></div><span className="text-[10px] text-slate-500">{t.status.replace("_"," ")}</span></div>)}</div> : <Empty text="No open tasks. Add a small next step to keep momentum."/>}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel id="content" title="Content pipeline" subtitle="Turn real work into useful content" action="Open studio">
            {ideas.length ? <div className="space-y-3">{ideas.map(i => <div key={i.id} className="flex items-start gap-3"><div className="mt-0.5 rounded-lg bg-fuchsia-400/10 p-2 text-fuchsia-300"><Clapperboard size={15}/></div><div className="min-w-0 flex-1"><div className="text-sm">{i.title}</div><div className="mt-1 text-[11px] text-slate-500">{i.format.replace("_"," ")} · {i.status.replaceAll("_"," ")}</div></div><ArrowUpRight size={14} className="text-slate-600"/></div>)}</div> : <Empty text="Capture an engineering moment and turn it into your next post."/>}
          </Panel>
          <Panel id="journal" title="Recent work" subtitle="What moved forward lately">
            {sessions.length ? <div className="space-y-3">{sessions.map(s => <div key={s.id} className="border-l border-violet-400/30 pl-3"><div className="text-sm">{s.summary}</div><div className="mt-1 text-[11px] text-slate-500">{s.project} · {s.date}</div></div>)}</div> : <Empty text="Your development journal will show up here after your first capture."/>}
          </Panel>
          <div className="rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/10 to-sky-500/5 p-5"><div className="mb-2 flex items-center gap-2 text-sm font-medium text-violet-200"><Sparkles size={16}/> The daily loop</div><div className="grid grid-cols-4 gap-2 text-center text-[10px] text-slate-400">{["Build","Capture","Create","Publish"].map((x,i)=><div key={x}><div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-full bg-white/5 text-violet-200">{i+1}</div>{x}</div>)}</div></div>
        </div>
      </div>
    </section>

    <button onClick={() => setShowCapture(true)} className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-violet-500 px-4 py-3 text-sm font-medium text-white shadow-xl shadow-violet-950/40 hover:bg-violet-400 sm:bottom-7 sm:right-7">
      <Plus size={17}/> <span>Quick capture</span>
    </button>

    {showCapture && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"><div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#11151e] p-5 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">Quick capture</h2><p className="mt-1 text-xs text-slate-500">Get it out of your head. Organize it later.</p></div><button onClick={() => setShowCapture(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X size={18}/></button></div><select value={kind} onChange={e=>setKind(e.target.value)} className="mb-3 w-full rounded-xl border border-white/10 bg-[#0b0e14] px-3 py-2.5 text-sm"><option value="WORK_NOTE">Development note</option><option value="CONTENT_IDEA">Content idea</option><option value="TASK">Task / reminder</option><option value="LEARNING">Learning note</option></select><textarea value={capture} onChange={e=>setCapture(e.target.value)} placeholder="What did you build, fix, learn, or think of?" rows={5} className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0e14] p-3 text-sm outline-none focus:border-violet-400"/><button onClick={submitCapture} className="mt-3 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium hover:bg-violet-400">Save capture</button></div></div>}
  </main>;
}

function Stat({ label, value, note, icon }: { label: string; value: string; note: string; icon: React.ReactNode }) {
  return <div className="rounded-2xl border border-white/8 bg-[#0e121a] p-4"><div className="mb-4 flex items-center justify-between text-xs text-slate-500">{label}<span className="text-violet-300">{icon}</span></div><div className="text-3xl font-semibold tracking-tight">{value}</div><div className="mt-1 text-[11px] text-slate-500">{note}</div></div>;
}
function Panel({ title, subtitle, action, id, children }: { title: string; subtitle: string; action?: string; id?: string; children: React.ReactNode }) {
  return <section id={id} className="rounded-2xl border border-white/8 bg-[#0e121a] p-5"><div className="mb-5 flex items-start justify-between"><div><h2 className="font-medium">{title}</h2><p className="mt-1 text-xs text-slate-500">{subtitle}</p></div>{action && <button className="text-xs text-violet-300">{action}</button>}</div>{children}</section>;
}
function Empty({ text }: { text: string }) { return <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs leading-5 text-slate-500">{text}</div>; }
