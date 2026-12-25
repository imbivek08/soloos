"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Clock3, FolderKanban, ListTodo, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Modal } from "@/components/modal";
import { Toast, useToast } from "@/components/toast";

type Project = { id: string; name: string };
type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
type Task = {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: number;
  project: Project;
};

const columns: { status: TaskStatus; label: string; hint: string; dot: string }[] = [
  { status: "TODO", label: "To do", hint: "Captured, not started", dot: "bg-slate-400" },
  { status: "IN_PROGRESS", label: "In progress", hint: "Currently moving", dot: "bg-sky-400" },
  { status: "DONE", label: "Done", hint: "Shipped and closed", dot: "bg-emerald-400" }
];

const priorityOptions = [
  { value: 1, label: "1 · High" },
  { value: 2, label: "2 · Normal" },
  { value: 3, label: "3 · Low" },
  { value: 4, label: "4 · Later" },
  { value: 5, label: "5 · Someday" }
];

function priorityClass(priority: number) {
  if (priority === 1) return "bg-rose-400/10 text-rose-300";
  if (priority === 2) return "bg-amber-400/10 text-amber-300";
  if (priority === 3) return "bg-sky-400/10 text-sky-300";
  return "bg-white/[0.04] text-slate-400";
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [priority, setPriority] = useState("2");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [taskQuery, setTaskQuery] = useState("");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    status: "TODO" as TaskStatus,
    priority: "2",
    projectId: ""
  });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const { message, showToast } = useToast();

  const load = useCallback(async () => {
    try {
      const [taskResponse, projectResponse] = await Promise.all([fetch("/api/tasks"), fetch("/api/projects")]);
      if (taskResponse.status === 401 || projectResponse.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!taskResponse.ok || !projectResponse.ok) throw new Error("Request failed");
      const [taskBody, projectBody] = await Promise.all([taskResponse.json(), projectResponse.json()]);
      setTasks(taskBody.data ?? []);
      const nextProjects: Project[] = projectBody.data ?? [];
      setProjects(nextProjects);
      setProjectId(current => (nextProjects.some(project => project.id === current) ? current : nextProjects[0]?.id ?? ""));
      setProjectFilter(current =>
        current === "ALL" || nextProjects.some(project => project.id === current) ? current : "ALL"
      );
    } catch {
      setError("Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, projectId, priority: Number(priority) })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? "Could not create task.");
        return;
      }
      setTitle("");
      showToast("Task added.");
      await load();
    } catch {
      setError("Could not create task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(taskId: string, status: TaskStatus) {
    setError("");
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    if (!response.ok) {
      setError("Could not update task status.");
      return;
    }
    showToast("Task status updated.");
    await load();
  }

  async function confirmDelete() {
    if (!deleting) return;
    let response: Response;
    try {
      response = await fetch(`/api/tasks/${deleting.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete task.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not delete task.");
    }
    setDeleting(null);
    showToast("Task deleted.");
    await load();
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setEditForm({
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      priority: String(task.priority),
      projectId: task.project.id
    });
    setEditError("");
  }

  async function updateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTask) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const response = await fetch(`/api/tasks/${editingTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description.trim() || null,
          status: editForm.status,
          priority: Number(editForm.priority),
          projectId: editForm.projectId
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setEditError(body.error ?? "Could not update task.");
        return;
      }
      setEditingTask(null);
      showToast("Task updated.");
      await load();
    } catch {
      setEditError("Could not update task.");
    } finally {
      setSavingEdit(false);
    }
  }

  const openCount = tasks.filter(task => task.status !== "DONE").length;
  const query = taskQuery.trim().toLowerCase();
  const visibleTasks = tasks.filter(task => {
    const matchesProject = projectFilter === "ALL" || task.project.id === projectFilter;
    const matchesQuery =
      !query ||
      task.title.toLowerCase().includes(query) ||
      (task.description ?? "").toLowerCase().includes(query) ||
      task.project.name.toLowerCase().includes(query);
    return matchesProject && matchesQuery;
  });

  return (
    <AppShell onCaptured={load}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Focus</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Tasks</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Keep the next step visible. Move work across the board as it progresses.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <ListTodo size={14} className="text-violet-300" />
            {openCount} open {openCount === 1 ? "task" : "tasks"}
          </div>
        </header>

        <section
          className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
          style={{ animationDelay: "60ms" }}
        >
          <form onSubmit={create} className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <label className="block flex-1 text-xs font-medium text-slate-400">
              Next task
              <input
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="What needs to happen?"
                required
                maxLength={180}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <label className="block text-xs font-medium text-slate-400 lg:w-52">
              Project
              <select
                value={projectId}
                onChange={event => setProjectId(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
              >
                {projects.length ? (
                  projects.map(project => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))
                ) : (
                  <option value="">No projects yet</option>
                )}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-400 lg:w-36">
              Priority
              <select
                value={priority}
                onChange={event => setPriority(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
              >
                {priorityOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={!projects.length || submitting}
              className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {submitting ? "Adding..." : "Add task"}
            </button>
          </form>

          {!projects.length && (
            <p className="mt-3 text-xs text-slate-500">
              Create a project first to start adding tasks.{" "}
              <Link href="/projects" className="text-violet-300 hover:text-violet-200">
                Go to projects
              </Link>
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}
        </section>

        {loading ? (
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#0d111a] px-5 py-10 text-sm text-slate-500">
            <Loader2 size={15} className="animate-spin" /> Loading tasks...
          </div>
        ) : (
          <>
            {tasks.length > 0 && (
              <div className="animate-solo-rise flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-200">Board</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative block w-full sm:w-56">
                    <span className="sr-only">Search tasks</span>
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                    />
                    <input
                      value={taskQuery}
                      onChange={event => setTaskQuery(event.target.value)}
                      placeholder="Search tasks..."
                      className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2 pl-8 pr-3 text-xs text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60"
                    />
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
              </div>
            )}
            <div className="animate-solo-rise grid gap-4 lg:grid-cols-3" style={{ animationDelay: "120ms" }}>
            {columns.map(column => {
              const columnTasks = visibleTasks.filter(task => task.status === column.status);
              return (
                <section key={column.status} className="rounded-2xl border border-white/[0.07] bg-[#0b0e16]/80 p-3.5">
                  <header className="mb-3 flex items-center justify-between gap-3 px-1.5 pt-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${column.dot}`} />
                      <h2 className="text-sm font-semibold text-slate-200">{column.label}</h2>
                      <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-400">
                        {columnTasks.length}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-600">{column.hint}</span>
                  </header>

                  <div className="space-y-2.5">
                    {columnTasks.length ? (
                      columnTasks.map(task => (
                        <article key={task.id} className="solo-card rounded-xl border border-white/[0.07] bg-[#0d111a] p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-sm font-medium leading-5 text-slate-100">{task.title}</div>
                              {task.description && task.description !== task.title && (
                                <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-500">{task.description}</p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(task)}
                                aria-label={`Edit ${task.title}`}
                                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-300"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting({ id: task.id, title: task.title })}
                                aria-label={`Delete ${task.title}`}
                                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px]">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.04] px-2 py-1 text-slate-400">
                              <FolderKanban size={11} /> {task.project.name}
                            </span>
                            <span className={`rounded-lg px-2 py-1 font-medium ${priorityClass(task.priority)}`}>
                              P{task.priority}
                            </span>
                          </div>

                          <div className="mt-3 border-t border-white/[0.06] pt-3">
                            <label htmlFor={`status-${task.id}`} className="sr-only">
                              Status for {task.title}
                            </label>
                            <select
                              id={`status-${task.id}`}
                              value={task.status}
                              onChange={event => void updateStatus(task.id, event.target.value as TaskStatus)}
                              className="w-full rounded-lg border border-white/10 bg-[#080b12] px-2.5 py-2 text-xs text-slate-300 outline-none transition-colors focus:border-violet-400/60"
                            >
                              <option value="TODO">To do</option>
                              <option value="IN_PROGRESS">In progress</option>
                              <option value="DONE">Done</option>
                            </select>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-8 text-center text-xs text-slate-600">
                        No tasks here.
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
            </div>
          </>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <Clock3 size={12} /> Captured tasks land in To do with normal priority.
        </p>
      </div>

      {editingTask && (
        <Modal
          title="Edit task"
          description="Adjust the details, project, or priority."
          onClose={() => setEditingTask(null)}
        >
          <form onSubmit={updateTask} className="space-y-4">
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
            <label className="block text-xs font-medium text-slate-400">
              Description <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={editForm.description}
                onChange={event => setEditForm(current => ({ ...current, description: event.target.value }))}
                rows={3}
                maxLength={5000}
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-400">
                Status
                <select
                  value={editForm.status}
                  onChange={event => setEditForm(current => ({ ...current, status: event.target.value as TaskStatus }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  <option value="TODO">To do</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="DONE">Done</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Priority
                <select
                  value={editForm.priority}
                  onChange={event => setEditForm(current => ({ ...current, priority: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {priorityOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Project
                <select
                  value={editForm.projectId}
                  onChange={event => setEditForm(current => ({ ...current, projectId: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {projects.map(project => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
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
                onClick={() => setEditingTask(null)}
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
          title="Delete task?"
          message={`Delete "${deleting.title}"? This can't be undone.`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      <Toast message={message} />
    </AppShell>
  );
}
