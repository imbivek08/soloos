"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Briefcase,
  Code2,
  ExternalLink,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  User
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Modal } from "@/components/modal";
import { Toast, useToast } from "@/components/toast";
import { PROJECT_KINDS, PROJECT_KIND_META, type ProjectKind } from "@/lib/areas";

type Project = {
  id: string;
  name: string;
  description?: string | null;
  repoUrl?: string | null;
  kind: ProjectKind;
  clientName?: string | null;
  status: string;
  _count?: { tasks: number; sessions: number };
};

const kindTone: Record<ProjectKind, string> = {
  PERSONAL: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  FREELANCE: "border-amber-400/20 bg-amber-400/10 text-amber-300"
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ProjectKind>("PERSONAL");
  const [clientName, setClientName] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    kind: ProjectKind;
    clientName: string;
    description: string;
    repoUrl: string;
    status: string;
  }>({ name: "", kind: "PERSONAL", clientName: "", description: "", repoUrl: "", status: "ACTIVE" });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"ALL" | ProjectKind>("ALL");
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const { message, showToast } = useToast();

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/projects");
      if (response.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!response.ok) throw new Error("Request failed");
      const body = await response.json();
      setProjects(body.data ?? []);
    } catch {
      setError("Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          kind,
          clientName: clientName.trim() || undefined,
          description: description.trim() || undefined,
          repoUrl: repoUrl.trim() || undefined
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? "Could not create project.");
        return;
      }
      setName("");
      setKind("PERSONAL");
      setClientName("");
      setDescription("");
      setRepoUrl("");
      showToast("Project created.");
      await load();
    } catch {
      setError("Could not create project.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    let response: Response;
    try {
      response = await fetch(`/api/projects/${deleting.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete project.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not delete project.");
    }
    setDeleting(null);
    showToast("Project deleted.");
    await load();
  }

  function openEdit(project: Project) {
    setEditing(project);
    setEditForm({
      name: project.name,
      kind: project.kind,
      clientName: project.clientName ?? "",
      description: project.description ?? "",
      repoUrl: project.repoUrl ?? "",
      status: project.status
    });
    setEditError("");
  }

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const response = await fetch(`/api/projects/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          kind: editForm.kind,
          clientName: editForm.clientName.trim() || null,
          description: editForm.description.trim() || null,
          repoUrl: editForm.repoUrl.trim() || null,
          status: editForm.status
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setEditError(body.error ?? "Could not update project.");
        return;
      }
      setEditing(null);
      showToast("Project updated.");
      await load();
    } catch {
      setEditError("Could not update project.");
    } finally {
      setSavingEdit(false);
    }
  }

  const filteredProjects = projects.filter(project => {
    if (kindFilter !== "ALL" && project.kind !== kindFilter) return false;
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return (
      project.name.toLowerCase().includes(needle) ||
      (project.clientName ?? "").toLowerCase().includes(needle) ||
      (project.description ?? "").toLowerCase().includes(needle) ||
      (project.repoUrl ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <AppShell onCaptured={load}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Build</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Projects</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Give each thing you&apos;re building a home — personal builds and freelance client work
              side by side — then attach tasks and work sessions to it.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <FolderKanban size={14} className="text-violet-300" />
            {projects.length} {projects.length === 1 ? "project" : "projects"}
          </div>
        </header>
        {error && !editing && (
          <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <section
          className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
          style={{ animationDelay: "60ms" }}
        >
          <div className="mb-5 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/10 text-violet-300">
              <Plus size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">New project</h2>
              <p className="text-[11px] text-slate-500">Start with a name. You can add details later.</p>
            </div>
          </div>

          <form onSubmit={create}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Project name
                <input
                  value={name}
                  onChange={event => setName(event.target.value)}
                  placeholder="e.g. SoloOS"
                  required
                  maxLength={120}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Project kind
                <select
                  value={kind}
                  onChange={event => setKind(event.target.value as ProjectKind)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {PROJECT_KINDS.map(value => (
                    <option key={value} value={value}>
                      {PROJECT_KIND_META[value].label}
                    </option>
                  ))}
                </select>
                <span className="mt-1.5 block text-[11px] font-normal text-slate-600">
                  {PROJECT_KIND_META[kind].hint}
                </span>
              </label>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Client name <span className="font-normal text-slate-600">optional</span>
                <input
                  value={clientName}
                  onChange={event => setClientName(event.target.value)}
                  placeholder="e.g. Northwind Studio"
                  maxLength={120}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Repository URL <span className="font-normal text-slate-600">optional</span>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={event => setRepoUrl(event.target.value)}
                  placeholder="https://github.com/you/project"
                  maxLength={2048}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            <label className="mt-4 block text-xs font-medium text-slate-400">
              Description <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="What are you building, and why?"
                rows={2}
                maxLength={5000}
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && <Loader2 size={15} className="animate-spin" />}
                {submitting ? "Creating..." : "Create project"}
              </button>
            </div>
          </form>
        </section>

        <section className="animate-solo-rise space-y-4" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-200">Your projects</h2>
              {!loading && projects.length > 0 && <span className="text-[11px] text-slate-500">Recently updated</span>}
            </div>
            {projects.length > 0 && (
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  Kind
                  <select
                    value={kindFilter}
                    onChange={event => setKindFilter(event.target.value as "ALL" | ProjectKind)}
                    aria-label="Filter projects by kind"
                    className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                  >
                    <option value="ALL">All kinds</option>
                    {PROJECT_KINDS.map(value => (
                      <option key={value} value={value}>
                        {PROJECT_KIND_META[value].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="relative block w-full sm:w-64">
                  <span className="sr-only">Search projects</span>
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                  <input
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="Search projects..."
                    className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2 pl-9 pr-3 text-xs text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#0d111a] px-5 py-10 text-sm text-slate-500">
              <Loader2 size={15} className="animate-spin" /> Loading projects...
            </div>
          ) : projects.length ? (
            filteredProjects.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredProjects.map(project => (
                <article
                  key={project.id}
                  className="solo-card flex flex-col rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`grid h-10 w-10 place-items-center rounded-xl ${
                          project.kind === "FREELANCE"
                            ? "bg-amber-400/10 text-amber-300"
                            : "bg-sky-400/10 text-sky-300"
                        }`}
                      >
                        {project.kind === "FREELANCE" ? <Briefcase size={18} /> : <Code2 size={18} />}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${kindTone[project.kind]}`}
                      >
                        {project.kind === "FREELANCE" ? <Briefcase size={10} /> : <User size={10} />}
                        {PROJECT_KIND_META[project.kind].label}
                      </span>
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

                  <h3 className="mt-4 truncate text-base font-semibold text-slate-100">{project.name}</h3>
                  {project.clientName && (
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-200/75">
                      <Briefcase size={11} /> {project.clientName}
                    </p>
                  )}
                  {project.description ? (
                    <p className="mt-1.5 text-xs leading-5 text-slate-500">{project.description}</p>
                  ) : (
                    <p className="mt-1.5 text-xs italic text-slate-600">No description yet</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="rounded-lg bg-white/[0.04] px-2 py-1">{project._count?.tasks ?? 0} tasks</span>
                    <span className="rounded-lg bg-white/[0.04] px-2 py-1">{project._count?.sessions ?? 0} sessions</span>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    {project.repoUrl ? (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-slate-200"
                      >
                        <ExternalLink size={13} /> Repository
                      </a>
                    ) : (
                      <span className="px-2 text-[11px] text-slate-600">No repository</span>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        aria-label={`Edit ${project.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-500 transition-colors hover:bg-white/[0.05] hover:text-slate-200"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting({ id: project.id, name: project.name })}
                        aria-label={`Delete ${project.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-200">No matching projects</p>
                <p className="mt-1 text-xs text-slate-500">Try a different name or kind, or clear the filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setKindFilter("ALL");
                  }}
                  className="mt-4 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                >
                  Clear search
                </button>
              </div>
            )
          ) : (
            <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                <FolderKanban size={19} />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-200">No projects yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                Create your first project above. Tasks captured from the dashboard attach to your most recently updated project.
              </p>
            </div>
          )}
        </section>
      </div>

      {editing && (
        <Modal
          title="Edit project"
          description="Update details or archive a project you're no longer actively working on."
          onClose={() => setEditing(null)}
        >
          <form onSubmit={updateProject}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Project name
                <input
                  value={editForm.name}
                  onChange={event => setEditForm(current => ({ ...current, name: event.target.value }))}
                  data-autofocus
                  required
                  maxLength={120}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Status
                <select
                  value={editForm.status}
                  onChange={event => setEditForm(current => ({ ...current, status: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </label>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Project kind
                <select
                  value={editForm.kind}
                  onChange={event =>
                    setEditForm(current => ({ ...current, kind: event.target.value as ProjectKind }))
                  }
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {PROJECT_KINDS.map(value => (
                    <option key={value} value={value}>
                      {PROJECT_KIND_META[value].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Client name <span className="font-normal text-slate-600">optional</span>
                <input
                  value={editForm.clientName}
                  onChange={event =>
                    setEditForm(current => ({ ...current, clientName: event.target.value }))
                  }
                  maxLength={120}
                  placeholder="e.g. Northwind Studio"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            <label className="mt-4 block text-xs font-medium text-slate-400">
              Repository URL <span className="font-normal text-slate-600">optional</span>
              <input
                type="url"
                value={editForm.repoUrl}
                onChange={event => setEditForm(current => ({ ...current, repoUrl: event.target.value }))}
                maxLength={2048}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <label className="mt-4 block text-xs font-medium text-slate-400">
              Description <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={editForm.description}
                onChange={event => setEditForm(current => ({ ...current, description: event.target.value }))}
                rows={4}
                maxLength={5000}
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            {editError && (
              <p role="alert" className="mt-4 rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {editError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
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
          title="Delete project?"
          message={`Delete "${deleting.name}"? Its tasks will also be deleted. Work sessions stay in your journal without a project.`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      <Toast message={message} />
    </AppShell>
  );
}
