"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Clapperboard, ExternalLink, Loader2, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Modal } from "@/components/modal";
import { Toast, useToast } from "@/components/toast";
import {
  clearDraft,
  CONTENT_DRAFT_KEY,
  contentEditDraftKey,
  hasDraftContent,
  readDraft,
  saveDraft
} from "@/lib/drafts";
import { safeHttpUrl } from "@/lib/url";

const contentStatuses = [
  "IDEA",
  "DRAFT",
  "READY_TO_RECORD",
  "RECORDED",
  "EDITING",
  "READY_TO_PUBLISH",
  "PUBLISHED"
] as const;

const contentFormats = ["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"] as const;

type ContentStatus = (typeof contentStatuses)[number];
type ContentFormat = (typeof contentFormats)[number];

type Idea = {
  id: string;
  title: string;
  source?: string | null;
  angle?: string | null;
  format: ContentFormat;
  status: ContentStatus;
  draft?: string | null;
  platform?: string | null;
  publishedUrl?: string | null;
  publishedAt?: string | null;
  updatedAt?: string;
  workSession?: { id: string; summary: string } | null;
};

type SessionOption = { id: string; summary: string };

type ContentDraft = { title: string; format: ContentFormat };
const contentDraftFields = ["title", "format"] as const satisfies readonly (keyof ContentDraft)[];
const contentDraftDefaults: Record<string, string> = { title: "", format: "SHORT_VIDEO" };

type ContentEditDraft = {
  title: string;
  format: ContentFormat;
  status: ContentStatus;
  source: string;
  angle: string;
  draft: string;
  platform: string;
  publishedUrl: string;
  workSessionId: string;
};

const contentEditDraftFields = [
  "title",
  "format",
  "status",
  "source",
  "angle",
  "draft",
  "platform",
  "publishedUrl",
  "workSessionId"
] as const satisfies readonly (keyof ContentEditDraft)[];

type EditFormState = {
  title: string;
  format: ContentFormat;
  status: ContentStatus;
  source: string;
  angle: string;
  draft: string;
  platform: string;
  publishedUrl: string;
  workSessionId: string;
};

function editFormFromIdea(idea: Idea): EditFormState {
  return {
    title: idea.title,
    format: idea.format,
    status: idea.status,
    source: idea.source ?? "",
    angle: idea.angle ?? "",
    draft: idea.draft ?? "",
    platform: idea.platform ?? "",
    publishedUrl: idea.publishedUrl ?? "",
    workSessionId: idea.workSession?.id ?? ""
  };
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

const statusStyles: Record<string, string> = {
  IDEA: "border-white/10 bg-white/[0.04] text-slate-300",
  DRAFT: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  READY_TO_RECORD: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  RECORDED: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300",
  EDITING: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  READY_TO_PUBLISH: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300",
  PUBLISHED: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
};

function sentenceCase(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function countStage(ideas: Idea[], statuses: ContentStatus[]) {
  return ideas.filter(idea => statuses.includes(idea.status)).length;
}

export default function ContentPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<ContentFormat>("SHORT_VIDEO");
  const [filter, setFilter] = useState<"ALL" | ContentStatus>("ALL");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    title: "",
    format: "SHORT_VIDEO",
    status: "IDEA",
    source: "",
    angle: "",
    draft: "",
    platform: "",
    publishedUrl: "",
    workSessionId: ""
  });
  const [editDraftHydrated, setEditDraftHydrated] = useState(false);
  const [editDraftRestored, setEditDraftRestored] = useState(false);
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const { message, showToast } = useToast();

  const load = useCallback(async () => {
    try {
      const [contentResponse, sessionResponse] = await Promise.all([fetch("/api/content"), fetch("/api/sessions")]);
      if (contentResponse.status === 401 || sessionResponse.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!contentResponse.ok || !sessionResponse.ok) throw new Error("Request failed");
      const [contentBody, sessionBody] = await Promise.all([contentResponse.json(), sessionResponse.json()]);
      setIdeas(contentBody.data ?? []);
      const nextSessions: SessionOption[] = (sessionBody.data ?? []).map((session: SessionOption) => ({
        id: session.id,
        summary: session.summary
      }));
      setSessions(nextSessions);
    } catch {
      setError("Could not load content ideas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const saved = readDraft<ContentDraft>(CONTENT_DRAFT_KEY, contentDraftFields);
    if (saved && hasDraftContent(saved, contentDraftDefaults)) {
      if (saved.title !== undefined) setTitle(saved.title);
      if (saved.format !== undefined && contentFormats.includes(saved.format)) setFormat(saved.format);
      setDraftRestored(true);
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    const values: ContentDraft = { title, format };
    if (!hasDraftContent(values, contentDraftDefaults)) {
      clearDraft(CONTENT_DRAFT_KEY);
      return;
    }
    saveDraft(CONTENT_DRAFT_KEY, values);
  }, [draftHydrated, title, format]);

  useEffect(() => {
    if (!editing || !editDraftHydrated) return;
    const key = contentEditDraftKey(editing.id);
    const values: ContentEditDraft = { ...editForm };
    const baseline: Record<string, string> = { ...editFormFromIdea(editing) };
    if (!hasDraftContent(values, baseline)) {
      clearDraft(key);
      return;
    }
    saveDraft(key, values);
  }, [editing, editDraftHydrated, editForm]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, format })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? "Could not create content idea.");
        return;
      }
      clearDraft(CONTENT_DRAFT_KEY);
      setTitle("");
      setFormat("SHORT_VIDEO");
      setFilter("ALL");
      setQuery("");
      setDraftRestored(false);
      showToast("Content idea added.");
      await load();
    } catch {
      setError("Could not create content idea.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(id: string, status: ContentStatus) {
    setError("");
    const response = await fetch(`/api/content/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    if (!response.ok) {
      setError("Could not update content status.");
      return;
    }
    showToast("Status updated.");
    await load();
  }

  async function confirmDelete() {
    if (!deleting) return;
    let response: Response;
    try {
      response = await fetch(`/api/content/${deleting.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete content idea.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not delete content idea.");
    }
    setDeleting(null);
    clearDraft(contentEditDraftKey(deleting.id));
    showToast("Content idea deleted.");
    await load();
  }

  function openEdit(idea: Idea) {
    const baseline = editFormFromIdea(idea);
    const saved = readDraft<ContentEditDraft>(contentEditDraftKey(idea.id), contentEditDraftFields);
    let next: EditFormState = baseline;
    let restored = false;

    if (saved && hasDraftContent(saved, baseline)) {
      next = { ...baseline };
      if (saved.title !== undefined) next.title = saved.title;
      if (saved.format !== undefined && contentFormats.includes(saved.format)) next.format = saved.format;
      if (saved.status !== undefined && contentStatuses.includes(saved.status)) next.status = saved.status;
      if (saved.source !== undefined) next.source = saved.source;
      if (saved.angle !== undefined) next.angle = saved.angle;
      if (saved.draft !== undefined) next.draft = saved.draft;
      if (saved.platform !== undefined) next.platform = saved.platform;
      if (saved.publishedUrl !== undefined) next.publishedUrl = saved.publishedUrl;
      if (
        saved.workSessionId !== undefined &&
        (saved.workSessionId === "" || sessions.some(session => session.id === saved.workSessionId))
      ) {
        next.workSessionId = saved.workSessionId;
      }
      restored = hasDraftContent(next, baseline);
    }

    setEditing(idea);
    setEditForm(next);
    setEditDraftRestored(restored);
    setEditDraftHydrated(true);
    setEditError("");
  }

  function closeEdit() {
    setEditing(null);
    setEditDraftRestored(false);
    setEditDraftHydrated(false);
    setEditError("");
  }

  function discardEditDraft() {
    if (!editing) return;
    clearDraft(contentEditDraftKey(editing.id));
    setEditForm(editFormFromIdea(editing));
    setEditDraftRestored(false);
  }

  function discardCreateDraft() {
    clearDraft(CONTENT_DRAFT_KEY);
    setTitle("");
    setFormat("SHORT_VIDEO");
    setDraftRestored(false);
  }

  async function updateIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const response = await fetch(`/api/content/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title,
          format: editForm.format,
          status: editForm.status,
          source: editForm.source.trim() || null,
          angle: editForm.angle.trim() || null,
          draft: editForm.draft.trim() || null,
          platform: editForm.platform.trim() || null,
          publishedUrl: editForm.publishedUrl.trim() || null,
          workSessionId: editForm.workSessionId || null
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setEditError(body.error ?? "Could not update content idea.");
        return;
      }
      clearDraft(contentEditDraftKey(editing.id));
      closeEdit();
      showToast("Content idea updated.");
      await load();
    } catch {
      setEditError("Could not update content idea.");
    } finally {
      setSavingEdit(false);
    }
  }

  const stages = [
    { label: "Ideas", value: countStage(ideas, ["IDEA"]), className: "text-slate-300" },
    {
      label: "Drafting",
      value: countStage(ideas, ["DRAFT", "READY_TO_RECORD"]),
      className: "text-violet-300"
    },
    { label: "In production", value: countStage(ideas, ["RECORDED", "EDITING"]), className: "text-amber-300" },
    {
      label: "Ready / live",
      value: countStage(ideas, ["READY_TO_PUBLISH", "PUBLISHED"]),
      className: "text-emerald-300"
    }
  ];

  const needle = query.trim().toLowerCase();
  const stageFilteredIdeas = filter === "ALL" ? ideas : ideas.filter(idea => idea.status === filter);
  const filteredIdeas = needle
    ? stageFilteredIdeas.filter(idea =>
        [idea.title, idea.source, idea.angle, idea.draft, idea.platform, idea.publishedUrl, idea.workSession?.summary]
          .filter(Boolean)
          .some(value => (value as string).toLowerCase().includes(needle))
      )
    : stageFilteredIdeas;

  return (
    <AppShell onCaptured={load}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Create</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Content studio</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Turn real work into useful content. Track each idea from first spark to published piece.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <Clapperboard size={14} className="text-violet-300" />
            {ideas.length} {ideas.length === 1 ? "piece" : "pieces"}
          </div>
        </header>

        <section
          className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
          style={{ animationDelay: "60ms" }}
        >
          {draftRestored && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-violet-400/15 bg-violet-500/[0.06] px-3 py-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw size={12} className="shrink-0 text-violet-300" /> Unsaved idea draft restored from this
                device.
              </span>
              <button
                type="button"
                onClick={discardCreateDraft}
                className="shrink-0 rounded-lg px-2 py-1 font-medium text-violet-200 transition-colors hover:bg-violet-500/15"
              >
                Discard
              </button>
            </div>
          )}
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 text-xs font-medium text-slate-400">
              New content idea
              <input
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="What do you want to share?"
                required
                maxLength={180}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <label className="block text-xs font-medium text-slate-400 sm:w-44">
              Format
              <select
                value={format}
                onChange={event => setFormat(event.target.value as ContentFormat)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
              >
                {contentFormats.map(item => (
                  <option key={item} value={item}>
                    {sentenceCase(item)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {submitting ? "Adding..." : "Add idea"}
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}
        </section>

        <div className="animate-solo-rise grid gap-3 sm:grid-cols-2 xl:grid-cols-4" style={{ animationDelay: "100ms" }}>
          {stages.map(stage => (
            <div key={stage.label} className="rounded-2xl border border-white/[0.07] bg-[#0d111a] p-4">
              <div className="text-xs text-slate-500">{stage.label}</div>
              <div className={`mt-2 text-2xl font-semibold tracking-tight ${stage.className}`}>
                {String(stage.value).padStart(2, "0")}
              </div>
            </div>
          ))}
        </div>

        <section className="animate-solo-rise space-y-4" style={{ animationDelay: "140ms" }}>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === "ALL"
                  ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                  : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-slate-200"
              }`}
            >
              All <span className="ml-1 text-[10px] opacity-70">{ideas.length}</span>
            </button>
            {contentStatuses.map(status => {
              const count = ideas.filter(idea => idea.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilter(status)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === status
                      ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                      : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {sentenceCase(status)} <span className="ml-1 text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
            </div>
            <label className="relative block w-full xl:w-64">
              <span className="sr-only">Search content ideas</span>
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search ideas, drafts..."
                className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2 pl-9 pr-3 text-xs text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#0d111a] px-5 py-10 text-sm text-slate-500">
              <Loader2 size={15} className="animate-spin" /> Loading content pipeline...
            </div>
          ) : filteredIdeas.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredIdeas.map(idea => {
                const publishedHref = safeHttpUrl(idea.publishedUrl);
                return (
                <article
                  key={idea.id}
                  className="solo-card flex flex-col rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${
                          statusStyles[idea.status] ?? statusStyles.IDEA
                        }`}
                      >
                        {sentenceCase(idea.status)}
                      </span>
                      <span className="rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] text-slate-400">
                        {sentenceCase(idea.format)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(idea)}
                        aria-label={`Edit ${idea.title}`}
                        className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-300"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting({ id: idea.id, title: idea.title })}
                        aria-label={`Delete ${idea.title}`}
                        className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-4 text-base font-semibold leading-6 text-slate-100">{idea.title}</h3>
                  {idea.workSession && (
                    <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg bg-violet-500/10 px-2.5 py-1 text-[11px] text-violet-200">
                      <span className="truncate">From: {idea.workSession.summary}</span>
                    </p>
                  )}
                  {idea.source && <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-500">{idea.source}</p>}
                  {idea.angle && <p className="mt-1.5 line-clamp-2 text-xs italic leading-5 text-slate-500">{idea.angle}</p>}
                  {idea.draft && (
                    <p className="mt-2 line-clamp-2 rounded-lg bg-black/20 p-2.5 text-[11px] leading-4 text-slate-500">
                      {idea.draft}
                    </p>
                  )}
                  {idea.status === "PUBLISHED" && (idea.publishedAt || publishedHref) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {idea.publishedAt && (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={12} /> Published {formatDate(idea.publishedAt)}
                        </span>
                      )}
                      {publishedHref && (
                        <a
                          href={publishedHref}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-emerald-300 transition-colors hover:text-emerald-200"
                        >
                          View piece <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="mt-auto pt-5">
                    <label
                      htmlFor={`idea-status-${idea.id}`}
                      className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600"
                    >
                      Move to
                    </label>
                    <select
                      id={`idea-status-${idea.id}`}
                      value={idea.status}
                      onChange={event => void updateStatus(idea.id, event.target.value as ContentStatus)}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                    >
                      {contentStatuses.map(status => (
                        <option key={status} value={status}>
                          {sentenceCase(status)}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                <Clapperboard size={19} />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-200">
                {needle ? "No matching ideas" : filter === "ALL" ? "No content ideas yet" : "Nothing in this stage"}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                {needle
                  ? "Try a different search or clear the search field."
                  : filter === "ALL"
                    ? "Add an idea above or capture one from the dashboard. Your work is the source."
                    : "Choose another stage or add a fresh idea above."}
              </p>
              {needle && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="mt-4 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                >
                  Clear search
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {editing && (
        <Modal
          title="Edit content idea"
          description="Shape the idea, link it to a session, or write the draft."
          onClose={closeEdit}
        >
          <form onSubmit={updateIdea} className="space-y-4">
            {editDraftRestored && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-violet-400/15 bg-violet-500/[0.06] px-3 py-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw size={12} className="shrink-0 text-violet-300" /> Unsaved changes restored from this
                  device.
                </span>
                <button
                  type="button"
                  onClick={discardEditDraft}
                  className="shrink-0 rounded-lg px-2 py-1 font-medium text-violet-200 transition-colors hover:bg-violet-500/15"
                >
                  Discard
                </button>
              </div>
            )}
            <label className="block text-xs font-medium text-slate-400">
              Title
              <input
                value={editForm.title}
                onChange={event => setEditForm(current => ({ ...current, title: event.target.value }))}
                data-autofocus
                required
                maxLength={180}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Format
                <select
                  value={editForm.format}
                  onChange={event => setEditForm(current => ({ ...current, format: event.target.value as ContentFormat }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {contentFormats.map(item => (
                    <option key={item} value={item}>
                      {sentenceCase(item)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Status
                <select
                  value={editForm.status}
                  onChange={event => setEditForm(current => ({ ...current, status: event.target.value as ContentStatus }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {contentStatuses.map(status => (
                    <option key={status} value={status}>
                      {sentenceCase(status)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Source <span className="font-normal text-slate-600">optional</span>
                <textarea
                  value={editForm.source}
                  onChange={event => setEditForm(current => ({ ...current, source: event.target.value }))}
                  rows={3}
                  maxLength={5000}
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Angle <span className="font-normal text-slate-600">optional</span>
                <textarea
                  value={editForm.angle}
                  onChange={event => setEditForm(current => ({ ...current, angle: event.target.value }))}
                  rows={3}
                  maxLength={5000}
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-slate-400">
              Draft <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={editForm.draft}
                onChange={event => setEditForm(current => ({ ...current, draft: event.target.value }))}
                rows={5}
                maxLength={50000}
                placeholder="Write or paste your draft..."
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm leading-6 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Platform <span className="font-normal text-slate-600">optional</span>
                <input
                  value={editForm.platform}
                  onChange={event => setEditForm(current => ({ ...current, platform: event.target.value }))}
                  maxLength={100}
                  placeholder="e.g. YouTube, LinkedIn"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Linked work session
                <select
                  value={editForm.workSessionId}
                  onChange={event => setEditForm(current => ({ ...current, workSessionId: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  <option value="">No linked session</option>
                  {sessions.map(session => (
                    <option key={session.id} value={session.id}>
                      {session.summary}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {editForm.status === "PUBLISHED" && (
              <label className="block text-xs font-medium text-slate-400">
                Published URL <span className="font-normal text-slate-600">optional</span>
                <input
                  type="url"
                  value={editForm.publishedUrl}
                  onChange={event => setEditForm(current => ({ ...current, publishedUrl: event.target.value }))}
                  maxLength={500}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
                <span className="mt-1 block text-[11px] leading-5 text-slate-600">
                  Shown in your weekly review. The publish date is stamped when status enters Published and cleared
                  when it leaves.
                </span>
              </label>
            )}
            {editError && (
              <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {editError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEdit}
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

      {deleting && (
        <ConfirmDialog
          title="Delete content idea?"
          message={`Delete "${deleting.title}"? This can't be undone.`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      <Toast message={message} />
    </AppShell>
  );
}
