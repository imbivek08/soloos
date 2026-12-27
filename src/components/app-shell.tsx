"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  BookOpen,
  CalendarCheck,
  CalendarRange,
  CheckSquare,
  Clapperboard,
  Command,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  X
} from "lucide-react";
import {
  FocusTimerDialog,
  FocusTimerTrigger,
  useFocusTimer,
  type FocusProjectOption
} from "@/components/focus-timer";
import { ProfileMenu } from "@/components/profile-menu";
import { Toast, useToast } from "@/components/toast";
import { useSession } from "@/lib/auth-client";
import { readLocalStorage, writeLocalStorage } from "@/lib/storage";

type AppShellProps = {
  children: ReactNode;
  user?: { name: string; email: string };
  onCaptured?: () => void | Promise<void>;
};

type ProjectOption = FocusProjectOption;

const LAST_PROJECT_STORAGE_KEY = "soloos:last-project-id";

function pickDefaultProjectId(projects: ProjectOption[], preferred: string | null | undefined): string {
  if (preferred && projects.some(project => project.id === preferred)) return preferred;
  return projects[0]?.id ?? "";
}

const navigation = [
  { href: "/", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/plan", label: "Daily plan", shortLabel: "Plan", icon: CalendarRange },
  { href: "/projects", label: "Projects", shortLabel: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", shortLabel: "Tasks", icon: ListTodo },
  { href: "/journal", label: "Dev journal", shortLabel: "Journal", icon: BookOpen },
  { href: "/content", label: "Content studio", shortLabel: "Studio", icon: Clapperboard },
  { href: "/review", label: "Weekly review", shortLabel: "Review", icon: CalendarCheck }
] as const;

const captureKinds = [
  { value: "WORK_NOTE", label: "Work note", hint: "Progress, context or a quick log", icon: MessageSquare },
  { value: "CONTENT_IDEA", label: "Content idea", hint: "Something worth sharing later", icon: Lightbulb },
  { value: "TASK", label: "Task", hint: "A next step for your latest project", icon: CheckSquare },
  { value: "LEARNING", label: "Learning note", hint: "A lesson learned for your journal", icon: GraduationCap }
] as const;

type CaptureKind = (typeof captureKinds)[number]["value"];

export function AppShell({ children, user, onCaptured }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const focus = useFocusTimer();
  const [showCapture, setShowCapture] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [capture, setCapture] = useState("");
  const [kind, setKind] = useState<CaptureKind>("WORK_NOTE");
  const [captureError, setCaptureError] = useState("");
  const [saving, setSaving] = useState(false);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [lastProjectId, setLastProjectId] = useState("");
  const [captureProjectId, setCaptureProjectId] = useState("");
  const captureProjectTouchedRef = useRef(false);
  const { message, showToast } = useToast();

  const displayName = user?.name ?? session?.user?.name ?? "Builder";
  const displayEmail = user?.email ?? session?.user?.email ?? "Signed in";

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/projects");
      if (!response.ok) return;
      const body = await response.json().catch(() => ({}));
      const list: ProjectOption[] = Array.isArray(body.data)
        ? body.data.map((project: { id: string; name: string }) => ({ id: project.id, name: project.name }))
        : [];
      setProjects(list);
      setProjectsLoaded(true);
    } catch {
      // Projects are optional context for capture and focus logging; failures should not block those flows.
    }
  }, []);

  useEffect(() => {
    setLastProjectId(readLocalStorage(LAST_PROJECT_STORAGE_KEY) ?? "");
    void loadProjects();
  }, [loadProjects]);

  const rememberProject = useCallback((projectId: string) => {
    if (!projectId) return;
    setLastProjectId(projectId);
    writeLocalStorage(LAST_PROJECT_STORAGE_KEY, projectId);
  }, []);

  const openCapture = useCallback(() => {
    setCaptureError("");
    captureProjectTouchedRef.current = false;
    const preferred = readLocalStorage(LAST_PROJECT_STORAGE_KEY) ?? lastProjectId;
    setCaptureProjectId(pickDefaultProjectId(projects, preferred));
    setShowCapture(true);
    void loadProjects();
  }, [lastProjectId, loadProjects, projects]);

  const closeCapture = useCallback(() => {
    setShowCapture(false);
    setCaptureError("");
  }, []);

  useEffect(() => {
    if (!showCapture || captureProjectTouchedRef.current) return;
    setCaptureProjectId(current => {
      if (current && projects.some(project => project.id === current)) return current;
      const preferred = readLocalStorage(LAST_PROJECT_STORAGE_KEY) ?? lastProjectId;
      return pickDefaultProjectId(projects, preferred);
    });
  }, [projects, showCapture, lastProjectId]);

  function openFocusDialog() {
    focus.syncNow();
    setShowFocus(true);
    void loadProjects();
  }

  const handleFocusLogged = useCallback(() => {
    if (onCaptured) void onCaptured();
    router.refresh();
  }, [onCaptured, router]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeCapture();
        return;
      }

      const target = event.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (
        !isTyping &&
        !showCapture &&
        !showFocus &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        openCapture();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeCapture, openCapture, showCapture, showFocus]);

  async function submitCapture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!capture.trim() || saving) return;
    if (kind === "TASK" && projectsLoaded && projects.length === 0) {
      setCaptureError("Create a project before capturing a task.");
      return;
    }

    setSaving(true);
    setCaptureError("");
    const selectedProject = projects.find(project => project.id === captureProjectId) ?? null;
    try {
      const payload: { text: string; kind: CaptureKind; projectId?: string } = { text: capture, kind };
      if (kind !== "CONTENT_IDEA" && captureProjectId) payload.projectId = captureProjectId;

      const response = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setCaptureError(
          typeof body.error === "string" ? body.error : "Could not save this capture. Please try again."
        );
        return;
      }

      if (kind !== "CONTENT_IDEA" && captureProjectId) rememberProject(captureProjectId);
      const landingMessage =
        kind === "CONTENT_IDEA"
          ? "Content idea saved to the studio."
          : kind === "TASK"
            ? selectedProject
              ? `Task captured in ${selectedProject.name}.`
              : "Task captured."
            : kind === "LEARNING"
              ? selectedProject
                ? `Learning note saved to ${selectedProject.name}.`
                : "Learning note saved to your journal."
              : selectedProject
                ? `Work note saved to ${selectedProject.name}.`
                : "Work note saved to your journal.";

      setCapture("");
      setShowCapture(false);
      showToast(landingMessage);
      if (onCaptured) void onCaptured();
      router.refresh();
    } catch {
      setCaptureError("Could not save this capture. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const selectedCaptureProject = projects.find(project => project.id === captureProjectId) ?? null;
  const noProjectsForTask = kind === "TASK" && projectsLoaded && projects.length === 0;

  return (
    <div className="relative min-h-screen bg-[#07090f] text-slate-100">
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-48 left-1/2 h-[460px] w-[760px] -translate-x-1/2 rounded-full bg-violet-600/[0.11] blur-[130px]" />
        <div className="absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-sky-500/[0.06] blur-[110px]" />
      </div>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-white/[0.07] bg-[#0a0d15]/95 px-4 py-6 backdrop-blur-xl lg:flex">
        <Link href="/" className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-950/40">
            <Command size={19} />
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight text-white">SoloOS</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Builder workspace</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={openCapture}
          className="mt-7 flex w-full items-center justify-between rounded-xl border border-violet-400/20 bg-violet-500/10 px-3.5 py-3 text-sm font-medium text-violet-200 transition-colors hover:border-violet-400/40 hover:bg-violet-500/15"
        >
          <span className="flex items-center gap-2">
            <Plus size={16} /> Quick capture
          </span>
          <kbd className="rounded-md border border-white/10 bg-black/20 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">C</kbd>
        </button>
        <FocusTimerTrigger timer={focus.timer} now={focus.now} onClick={openFocusDialog} />

        <div className="mb-2 mt-8 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">Workspace</div>
        <nav className="space-y-1" aria-label="Primary">
          {navigation.map(item => {
            const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-violet-500/12 font-medium text-violet-200"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                }`}
              >
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-300">
              <Sparkles size={13} /> Daily loop
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">Build, capture, create, publish. Your work is the source.</p>
          </div>
          <div className="border-t border-white/[0.07] pt-3">
            <ProfileMenu name={displayName} email={displayEmail} placement="up" align="left" />
          </div>
        </div>
      </aside>

      <div className="relative z-10 lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.07] bg-[#07090f]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
              <Command size={16} />
            </span>
            <span className="text-sm font-semibold tracking-tight">SoloOS</span>
          </Link>
          <div className="flex items-center gap-2">
            <FocusTimerTrigger timer={focus.timer} now={focus.now} onClick={openFocusDialog} compact />
            <button
              type="button"
              onClick={openCapture}
              aria-label="Quick capture"
              className="grid h-9 w-9 place-items-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-200 transition-colors hover:bg-violet-500/20"
            >
              <Plus size={17} />
            </button>
            <ProfileMenu name={displayName} email={displayEmail} compact placement="down" align="right" />
          </div>
        </header>

        <main className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
          <Toast message={message} />
          {children}
        </main>
      </div>

      <button
        type="button"
        onClick={openCapture}
        aria-label="Quick capture"
        className="fixed bottom-24 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500 text-white shadow-xl shadow-violet-950/50 transition-all hover:scale-105 hover:bg-violet-400 active:scale-95 sm:w-auto sm:gap-2 sm:px-4 lg:bottom-8 lg:right-8"
      >
        <Plus size={18} />
        <span className="hidden text-sm font-medium sm:inline">Quick capture</span>
      </button>

      <nav
        aria-label="Primary mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-[#0a0d15]/95 px-2 pb-2 pt-1.5 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-7">
          {navigation.map(item => {
            const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-[9px] transition-colors sm:text-[10px] ${
                  active ? "bg-violet-500/10 text-violet-200" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                <Icon size={17} />
                {item.shortLabel}
              </Link>
            );
          })}
        </div>
      </nav>

      {showCapture && (
        <div
          className="animate-solo-fade fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeCapture}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-capture-title"
            className="animate-solo-dialog w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-[#0f131e] shadow-2xl shadow-black/60"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2 id="quick-capture-title" className="text-base font-semibold text-white">
                  Quick capture
                </h2>
                <p className="mt-1 text-xs text-slate-500">Get it out of your head. Organize it later.</p>
              </div>
              <button
                type="button"
                onClick={closeCapture}
                aria-label="Close quick capture"
                className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitCapture} className="px-5 py-5 sm:px-6">
              <div className="grid gap-2 sm:grid-cols-2">
                {captureKinds.map(item => {
                  const Icon = item.icon;
                  const selected = kind === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setKind(item.value)}
                      className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        selected
                          ? "border-violet-400/45 bg-violet-500/10"
                          : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          selected ? "bg-violet-500/20 text-violet-200" : "bg-white/[0.04] text-slate-400"
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-xs font-medium ${selected ? "text-violet-100" : "text-slate-200"}`}>
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{item.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <label htmlFor="capture-text" className="mt-4 block text-xs font-medium text-slate-400">
                Capture
              </label>
              <textarea
                id="capture-text"
                value={capture}
                onChange={event => setCapture(event.target.value)}
                onKeyDown={event => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="What did you build, fix, learn, or think of?"
                rows={5}
                autoFocus
                maxLength={5000}
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] p-3.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600">
                <span>⌘/Ctrl + Enter to save</span>
                <span>{capture.length}/5000</span>
              </div>

              {kind !== "CONTENT_IDEA" && (
                <div className="mt-4">
                  <label htmlFor="capture-project" className="block text-xs font-medium text-slate-400">
                    Project{" "}
                    {kind === "TASK" ? (
                      <span className="font-normal text-slate-600">(lands in this project)</span>
                    ) : (
                      <span className="font-normal text-slate-600">optional</span>
                    )}
                  </label>
                  <select
                    id="capture-project"
                    value={captureProjectId}
                    onChange={event => {
                      captureProjectTouchedRef.current = true;
                      setCaptureProjectId(event.target.value);
                    }}
                    disabled={noProjectsForTask}
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {kind !== "TASK" && <option value="">No project (personal)</option>}
                    {projects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                    {kind === "TASK" && !projects.length && (
                      <option value="">{projectsLoaded ? "No projects yet" : "Loading projects..."}</option>
                    )}
                  </select>
                  <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                    {kind === "TASK" ? (
                      noProjectsForTask ? (
                        <>
                          Create a project before capturing a task.{" "}
                          <Link
                            href="/projects"
                            onClick={closeCapture}
                            className="text-violet-300 transition-colors hover:text-violet-200"
                          >
                            Open projects
                          </Link>
                        </>
                      ) : selectedCaptureProject ? (
                        `Task lands in ${selectedCaptureProject.name}.`
                      ) : (
                        "Tasks attach to your most recent project."
                      )
                    ) : selectedCaptureProject ? (
                      `Saves to ${selectedCaptureProject.name}.`
                    ) : (
                      "Saves to your personal journal."
                    )}
                  </p>
                </div>
              )}

              {captureError && (
                <p role="alert" className="mt-3 rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {captureError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving || !capture.trim() || noProjectsForTask}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving && <Loader2 size={15} className="animate-spin" />}
                {saving ? "Saving..." : "Save capture"}
              </button>
            </form>
          </div>
        </div>
      )}

      <FocusTimerDialog
        open={showFocus}
        onClose={() => setShowFocus(false)}
        timer={focus.timer}
        now={focus.now}
        onStart={focus.start}
        onPause={focus.pause}
        onResume={focus.resume}
        onStop={focus.stop}
        onReset={focus.reset}
        projects={projects}
        defaultProjectId={pickDefaultProjectId(projects, lastProjectId)}
        onRememberProject={rememberProject}
        onLogged={handleFocusLogged}
        onToast={showToast}
      />
    </div>
  );
}
