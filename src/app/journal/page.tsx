"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  CircleDot,
  Clapperboard,
  Clock3,
  Lightbulb,
  Loader2,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Modal } from "@/components/modal";
import { Toast, useToast } from "@/components/toast";
import { clearDraft, hasDraftContent, JOURNAL_DRAFT_KEY, readDraft, saveDraft } from "@/lib/drafts";
import {
  JOURNAL_CATEGORIES,
  JOURNAL_CATEGORY_META,
  type JournalCategory
} from "@/lib/areas";

type Project = { id: string; name: string };
type Session = {
  id: string;
  summary: string;
  details?: string | null;
  learnings?: string | null;
  blockers?: string | null;
  category: JournalCategory;
  startedAt: string;
  durationMin?: number | null;
  project?: Project | null;
};

const categoryTone: Record<JournalCategory, string> = {
  BUILD: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  READING: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  WRITING: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300",
  CONTENT: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300"
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

const ideaFormats = ["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"] as const;
type IdeaFormat = (typeof ideaFormats)[number];

function sentenceCase(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type JournalDraft = {
  summary: string;
  details: string;
  learnings: string;
  blockers: string;
  category: string;
  duration: string;
  projectId: string;
};

type EditSessionForm = {
  summary: string;
  details: string;
  learnings: string;
  blockers: string;
  category: JournalCategory;
  duration: string;
  projectId: string;
};

const journalDraftFields = [
  "summary",
  "details",
  "learnings",
  "blockers",
  "category",
  "duration",
  "projectId"
] as const satisfies readonly (keyof JournalDraft)[];

const journalDraftDefaults: Record<string, string> = {
  summary: "",
  details: "",
  learnings: "",
  blockers: "",
  category: "BUILD",
  duration: "",
  projectId: ""
};

export default function JournalPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [learnings, setLearnings] = useState("");
  const [blockers, setBlockers] = useState("");
  const [category, setCategory] = useState<JournalCategory>("BUILD");
  const [duration, setDuration] = useState("");
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | JournalCategory>("ALL");
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [editForm, setEditForm] = useState<EditSessionForm>({
    summary: "",
    details: "",
    learnings: "",
    blockers: "",
    category: "BUILD",
    duration: "",
    projectId: ""
  });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; summary: string } | null>(null);
  const { message, showToast } = useToast();

  const [ideaSession, setIdeaSession] = useState<Session | null>(null);
  const [ideaTitle, setIdeaTitle] = useState("");
  const [ideaFormat, setIdeaFormat] = useState<IdeaFormat>("SHORT_VIDEO");
  const [ideaAngle, setIdeaAngle] = useState("");
  const [ideaError, setIdeaError] = useState("");
  const [savingIdea, setSavingIdea] = useState(false);
  const [ideaCreated, setIdeaCreated] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sessionResponse, projectResponse] = await Promise.all([fetch("/api/sessions"), fetch("/api/projects")]);
      if (sessionResponse.status === 401 || projectResponse.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!sessionResponse.ok || !projectResponse.ok) throw new Error("Request failed");
      const [sessionBody, projectBody] = await Promise.all([sessionResponse.json(), projectResponse.json()]);
      setSessions(sessionBody.data ?? []);
      const nextProjects: Project[] = projectBody.data ?? [];
      setProjects(nextProjects);
      setProjectsLoaded(true);
      setProjectFilter(current =>
        current === "ALL" || nextProjects.some(project => project.id === current) ? current : "ALL"
      );
    } catch {
      setError("Could not load your journal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const saved = readDraft<JournalDraft>(JOURNAL_DRAFT_KEY, journalDraftFields);
    if (saved && hasDraftContent(saved, journalDraftDefaults)) {
      if (saved.summary !== undefined) setSummary(saved.summary);
      if (saved.details !== undefined) setDetails(saved.details);
      if (saved.learnings !== undefined) setLearnings(saved.learnings);
      if (saved.blockers !== undefined) setBlockers(saved.blockers);
      if (saved.category !== undefined) {
        setCategory(
          JOURNAL_CATEGORIES.includes(saved.category as JournalCategory)
            ? (saved.category as JournalCategory)
            : "BUILD"
        );
      }
      if (saved.duration !== undefined) setDuration(saved.duration);
      if (saved.projectId !== undefined) setProjectId(saved.projectId);
      setDraftRestored(true);
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    const values: JournalDraft = {
      summary,
      details,
      learnings,
      blockers,
      category,
      duration,
      projectId
    };
    if (!hasDraftContent(values, journalDraftDefaults)) {
      clearDraft(JOURNAL_DRAFT_KEY);
      return;
    }
    saveDraft(JOURNAL_DRAFT_KEY, values);
  }, [draftHydrated, summary, details, learnings, blockers, category, duration, projectId]);

  useEffect(() => {
    if (!projectsLoaded || !projectId) return;
    if (!projects.some(project => project.id === projectId)) setProjectId("");
  }, [projectsLoaded, projectId, projects]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const durationValue = Number(duration);
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary,
          details: details.trim() || undefined,
          learnings: learnings.trim() || undefined,
          blockers: blockers.trim() || undefined,
          category,
          durationMin: durationValue > 0 ? durationValue : undefined,
          projectId: projectId || undefined
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? "Could not save work session.");
        return;
      }
      clearDraft(JOURNAL_DRAFT_KEY);
      setSummary("");
      setDetails("");
      setLearnings("");
      setBlockers("");
      setCategory("BUILD");
      setDuration("");
      setProjectId("");
      setDraftRestored(false);
      showToast("Work session saved.");
      await load();
    } catch {
      setError("Could not save work session.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    let response: Response;
    try {
      response = await fetch(`/api/sessions/${deleting.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete work session.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not delete work session.");
    }
    setDeleting(null);
    showToast("Work session deleted.");
    await load();
  }

  function openEdit(session: Session) {
    setEditingSession(session);
    setEditForm({
      summary: session.summary,
      details: session.details ?? "",
      learnings: session.learnings ?? "",
      blockers: session.blockers ?? "",
      category: session.category,
      duration: session.durationMin ? String(session.durationMin) : "",
      projectId: session.project?.id ?? ""
    });
    setEditError("");
  }

  async function updateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingSession) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const durationValue = Number(editForm.duration);
      const response = await fetch(`/api/sessions/${editingSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: editForm.summary,
          details: editForm.details.trim() || null,
          learnings: editForm.learnings.trim() || null,
          blockers: editForm.blockers.trim() || null,
          category: editForm.category,
          durationMin: durationValue > 0 ? durationValue : null,
          projectId: editForm.projectId || null
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setEditError(body.error ?? "Could not update work session.");
        return;
      }
      setEditingSession(null);
      showToast("Work session updated.");
      await load();
    } catch {
      setEditError("Could not update work session.");
    } finally {
      setSavingEdit(false);
    }
  }

  function discardDraft() {
    clearDraft(JOURNAL_DRAFT_KEY);
    setSummary("");
    setDetails("");
    setLearnings("");
    setBlockers("");
    setCategory("BUILD");
    setDuration("");
    setProjectId("");
    setDraftRestored(false);
  }

  function openConvert(session: Session) {
    setIdeaSession(session);
    setIdeaTitle(session.summary);
    setIdeaFormat("SHORT_VIDEO");
    setIdeaAngle("");
    setIdeaError("");
    setIdeaCreated(false);
  }

  async function convertToIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ideaSession) return;
    setIdeaError("");
    setSavingIdea(true);
    try {
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: ideaTitle,
          format: ideaFormat,
          source: (ideaSession.details ?? ideaSession.summary).slice(0, 5000),
          angle: ideaAngle.trim() || undefined,
          workSessionId: ideaSession.id
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setIdeaError(body.error ?? "Could not create content idea.");
        return;
      }
      setIdeaCreated(true);
    } catch {
      setIdeaError("Could not create content idea.");
    } finally {
      setSavingIdea(false);
    }
  }

  const needle = query.trim().toLowerCase();
  const filtersActive = needle.length > 0 || projectFilter !== "ALL" || categoryFilter !== "ALL";
  const visibleSessions = sessions.filter(session => {
    const matchesProject = projectFilter === "ALL" || session.project?.id === projectFilter;
    const matchesCategory = categoryFilter === "ALL" || session.category === categoryFilter;
    const matchesQuery =
      !needle ||
      [
        session.summary,
        session.details,
        session.learnings,
        session.blockers,
        session.project?.name,
        JOURNAL_CATEGORY_META[session.category]?.label
      ]
        .filter((value): value is string => Boolean(value))
        .some(value => value.toLowerCase().includes(needle));
    return matchesProject && matchesCategory && matchesQuery;
  });

  return (
    <AppShell onCaptured={load}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Capture</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Development journal</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Record what moved forward while it&apos;s fresh. These notes become the raw material for content later.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <NotebookPen size={14} className="text-violet-300" />
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
          <section
            className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6 lg:sticky lg:top-6 lg:self-start"
            style={{ animationDelay: "60ms" }}
          >
            <div className="mb-5 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/10 text-violet-300">
                <NotebookPen size={15} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Record a session</h2>
                <p className="text-[11px] text-slate-500">A few honest lines beat a perfect report.</p>
              </div>
            </div>

            {draftRestored && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-violet-400/15 bg-violet-500/[0.06] px-3 py-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw size={12} className="shrink-0 text-violet-300" /> Unsaved draft restored from this
                  device.
                </span>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="shrink-0 rounded-lg px-2 py-1 font-medium text-violet-200 transition-colors hover:bg-violet-500/15"
                >
                  Discard
                </button>
              </div>
            )}

            <form onSubmit={create} className="space-y-4">
              <label className="block text-xs font-medium text-slate-400">
                Summary
                <input
                  value={summary}
                  onChange={event => setSummary(event.target.value)}
                  placeholder="What moved forward?"
                  required
                  maxLength={180}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>

              <label className="block text-xs font-medium text-slate-400">
                Details <span className="font-normal text-slate-600">optional</span>
                <textarea
                  value={details}
                  onChange={event => setDetails(event.target.value)}
                  placeholder="What did you build, fix, or learn?"
                  rows={4}
                  maxLength={10000}
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-400">
                  Life area
                  <select
                    value={category}
                    onChange={event => setCategory(event.target.value as JournalCategory)}
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                  >
                    {JOURNAL_CATEGORIES.map(value => (
                      <option key={value} value={value}>
                        {JOURNAL_CATEGORY_META[value].label}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1.5 block text-[11px] font-normal text-slate-600">
                    {JOURNAL_CATEGORY_META[category].hint}
                  </span>
                </label>
                <label className="block text-xs font-medium text-slate-400">
                  Duration (min) <span className="font-normal text-slate-600">optional</span>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={duration}
                    onChange={event => setDuration(event.target.value)}
                    placeholder="e.g. 45"
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-400">
                Project <span className="font-normal text-slate-600">optional</span>
                <select
                  value={projectId}
                  onChange={event => setProjectId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  <option value="">No project</option>
                  {projects.map(project => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-400">
                  Learnings <span className="font-normal text-slate-600">optional</span>
                  <textarea
                    value={learnings}
                    onChange={event => setLearnings(event.target.value)}
                    placeholder="Useful lessons"
                    rows={3}
                    maxLength={10000}
                    className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-400">
                  Blockers <span className="font-normal text-slate-600">optional</span>
                  <textarea
                    value={blockers}
                    onChange={event => setBlockers(event.target.value)}
                    placeholder="What's in the way?"
                    rows={3}
                    maxLength={10000}
                    className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                {submitting ? "Saving..." : "Record session"}
              </button>
            </form>
          </section>

          <section className="animate-solo-rise space-y-3" style={{ animationDelay: "120ms" }}>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-slate-200">Recent sessions</h2>
              {!loading && sessions.length > 0 && (
                <span className="text-[11px] text-slate-500">
                  {filtersActive ? `${visibleSessions.length} of ${sessions.length}` : "Newest first"}
                </span>
              )}
            </div>

            {!loading && sessions.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <label className="relative block min-w-0 flex-1 basis-56">
                  <span className="sr-only">Search journal</span>
                  <Search
                    size={13}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                  />
                  <input
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="Search sessions, details, learnings..."
                    className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2 pl-8 pr-3 text-xs text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  Area
                  <select
                    value={categoryFilter}
                    onChange={event =>
                      setCategoryFilter(event.target.value as "ALL" | JournalCategory)
                    }
                    aria-label="Filter journal by area"
                    className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                  >
                    <option value="ALL">All areas</option>
                    {JOURNAL_CATEGORIES.map(value => (
                      <option key={value} value={value}>
                        {JOURNAL_CATEGORY_META[value].label}
                      </option>
                    ))}
                  </select>
                </label>
                {projects.length > 1 && (
                  <label className="flex items-center gap-2 text-xs text-slate-500">
                    Project
                    <select
                      value={projectFilter}
                      onChange={event => setProjectFilter(event.target.value)}
                      className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                    >
                      <option value="ALL">All projects</option>
                      {projects.map(project => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {loading ? (
              <div className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#0d111a] px-5 py-10 text-sm text-slate-500">
                <Loader2 size={15} className="animate-spin" /> Loading journal...
              </div>
            ) : sessions.length ? (
              visibleSessions.length ? (
                visibleSessions.map(session => (
                <article key={session.id} className="solo-card rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={12} /> {formatDate(session.startedAt)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            categoryTone[session.category]
                          }`}
                        >
                          {JOURNAL_CATEGORY_META[session.category].label}
                        </span>
                        {session.project && (
                          <span className="rounded-full bg-sky-400/10 px-2 py-0.5 text-sky-300">{session.project.name}</span>
                        )}
                        {session.durationMin && (
                          <span className="inline-flex items-center gap-1">
                            <Clock3 size={12} /> {session.durationMin} min
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-100">{session.summary}</h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openConvert(session)}
                        aria-label={`Turn ${session.summary} into a content idea`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-violet-300 transition-colors hover:bg-violet-500/10 hover:text-violet-200"
                      >
                        <Clapperboard size={13} /> Idea
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(session)}
                        aria-label={`Edit work session ${session.summary}`}
                        className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-300"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting({ id: session.id, summary: session.summary })}
                        aria-label={`Delete work session ${session.summary}`}
                        className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {session.details && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-400">{session.details}</p>
                  )}

                  {(session.learnings || session.blockers) && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {session.learnings && (
                        <div className="rounded-xl border border-emerald-400/10 bg-emerald-400/[0.04] p-3">
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                            <Lightbulb size={12} /> Learned
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-300">{session.learnings}</p>
                        </div>
                      )}
                      {session.blockers && (
                        <div className="rounded-xl border border-amber-400/10 bg-amber-400/[0.04] p-3">
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-300">
                            <CircleDot size={12} /> Blockers
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-300">{session.blockers}</p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                    <Search size={19} />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">No matching sessions</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                    Try a different search or clear the filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setProjectFilter("ALL");
                      setCategoryFilter("ALL");
                    }}
                    className="mt-4 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                  >
                    Clear filters
                  </button>
                </div>
              )
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                  <NotebookPen size={19} />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-200">Nothing logged yet</p>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                  Record your first session with the form, or use Quick capture from anywhere in the workspace.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {editingSession && (
        <Modal
          title="Edit work session"
          description="Refine what you captured without losing the context."
          onClose={() => setEditingSession(null)}
        >
          <form onSubmit={updateSession} className="space-y-4">
            <label className="block text-xs font-medium text-slate-400">
              Summary
              <input
                value={editForm.summary}
                onChange={event => setEditForm(current => ({ ...current, summary: event.target.value }))}
                data-autofocus
                required
                maxLength={180}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <label className="block text-xs font-medium text-slate-400">
              Details <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={editForm.details}
                onChange={event => setEditForm(current => ({ ...current, details: event.target.value }))}
                rows={4}
                maxLength={10000}
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Life area
                <select
                  value={editForm.category}
                  onChange={event =>
                    setEditForm(current => ({
                      ...current,
                      category: event.target.value as JournalCategory
                    }))
                  }
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {JOURNAL_CATEGORIES.map(value => (
                    <option key={value} value={value}>
                      {JOURNAL_CATEGORY_META[value].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Duration (min)
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={editForm.duration}
                  onChange={event => setEditForm(current => ({ ...current, duration: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-slate-400">
              Project
              <select
                value={editForm.projectId}
                onChange={event => setEditForm(current => ({ ...current, projectId: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
              >
                <option value="">No project</option>
                {projects.map(project => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Learnings
                <textarea
                  value={editForm.learnings}
                  onChange={event => setEditForm(current => ({ ...current, learnings: event.target.value }))}
                  rows={3}
                  maxLength={10000}
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Blockers
                <textarea
                  value={editForm.blockers}
                  onChange={event => setEditForm(current => ({ ...current, blockers: event.target.value }))}
                  rows={3}
                  maxLength={10000}
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            {editError && (
              <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {editError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingSession(null)}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-50"
              >
                {savingEdit && <Loader2 size={15} className="animate-spin" />}
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {ideaSession && (
        <Modal
          title="Turn into content idea"
          description="Create a linked idea from this work session."
          onClose={() => setIdeaSession(null)}
        >
          {ideaCreated ? (
            <div className="text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
                <CheckCircle2 size={22} />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-100">Content idea created</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                It&apos;s linked to this work session and waiting in your content studio.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIdeaSession(null)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05]"
                >
                  Close
                </button>
                <Link
                  href="/content"
                  className="rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400"
                >
                  Open content studio
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={convertToIdea} className="space-y-4">
              <label className="block text-xs font-medium text-slate-400">
                Idea title
                <input
                  value={ideaTitle}
                  onChange={event => setIdeaTitle(event.target.value)}
                  data-autofocus
                  required
                  maxLength={180}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Format
                <select
                  value={ideaFormat}
                  onChange={event => setIdeaFormat(event.target.value as IdeaFormat)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {ideaFormats.map(format => (
                    <option key={format} value={format}>
                      {sentenceCase(format)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Angle <span className="font-normal text-slate-600">optional</span>
                <textarea
                  value={ideaAngle}
                  onChange={event => setIdeaAngle(event.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="What's the useful takeaway?"
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[11px] leading-5 text-slate-500">
                Source will default to the session details and stay linked to <span className="text-slate-300">{ideaSession.summary}</span>.
              </p>
              {ideaError && (
                <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {ideaError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIdeaSession(null)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingIdea}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-50"
                >
                  {savingIdea && <Loader2 size={15} className="animate-spin" />}
                  {savingIdea ? "Creating..." : "Create content idea"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete work session?"
          message={`Delete "${deleting.summary}"? Any linked content ideas stay, but they'll lose the session link.`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      <Toast message={message} />
    </AppShell>
  );
}
