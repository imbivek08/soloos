"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Project = { id: string; name: string };
type Task = { id: string; title: string; status: "TODO" | "IN_PROGRESS" | "DONE"; priority: number; project: Project };

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");

  const load = useCallback(async () => {
    const [taskRes, projectRes] = await Promise.all([fetch("/api/tasks"), fetch("/api/projects")]);
    if (taskRes.status === 401) location.assign("/sign-in");
    setTasks((await taskRes.json()).data ?? []);
    const projectData = (await projectRes.json()).data ?? [];
    setProjects(projectData);
    setProjectId(current => current || projectData[0]?.id || "");
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!projectId) return;
    await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, projectId }) });
    setTitle("");
    await load();
  }

  async function updateStatus(task: Task, status: Task["status"]) {
    await fetch(`/api/tasks/${task.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    await load();
  }

  async function remove(id: string) {
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <Link href="/" className="text-xs text-violet-300">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-semibold">Tasks</h1>
      <form onSubmit={create} className="mt-6 flex flex-wrap gap-3 rounded-2xl border border-white/8 bg-[#0e121a] p-4">
        <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="What needs to happen?" className="min-w-64 flex-1 rounded-xl border border-white/10 bg-[#090b10] px-3 py-2.5 text-sm" />
        <select value={projectId} onChange={e => setProjectId(e.target.value)} className="rounded-xl border border-white/10 bg-[#090b10] px-3 py-2.5 text-sm">
          {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <button disabled={!projects.length} className="rounded-xl bg-violet-500 px-4 py-2.5 text-sm disabled:opacity-50">Add task</button>
      </form>
      <div className="mt-5 space-y-2">
        {tasks.map(task => (
          <article key={task.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-[#0e121a] px-4 py-3">
            <select value={task.status} onChange={e => updateStatus(task, e.target.value as Task["status"])} className="rounded-lg border border-white/10 bg-[#090b10] px-2 py-1 text-xs">
              <option value="TODO">Todo</option><option value="IN_PROGRESS">In progress</option><option value="DONE">Done</option>
            </select>
            <div className="flex-1"><div className="text-sm">{task.title}</div><div className="mt-1 text-xs text-slate-500">{task.project.name}</div></div>
            <button onClick={() => remove(task.id)} className="text-xs text-red-300">Delete</button>
          </article>
        ))}
      </div>
    </main>
  );
}
