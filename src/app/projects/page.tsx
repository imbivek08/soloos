"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Project = { id: string; name: string; description?: string | null; repoUrl?: string | null; status: string };

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/projects");
    if (res.status === 401) location.assign("/sign-in");
    const body = await res.json();
    setProjects(body.data ?? []);
  }

  useEffect(() => { load(); }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description })
    });
    if (!res.ok) {
      setError("Could not create project.");
      return;
    }
    setName("");
    setDescription("");
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this project and its tasks?")) return;
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div><Link href="/" className="text-xs text-violet-300">← Dashboard</Link><h1 className="mt-2 text-3xl font-semibold">Projects</h1></div>
      </div>
      <form onSubmit={create} className="mb-6 rounded-2xl border border-white/8 bg-[#0e121a] p-5">
        <h2 className="font-medium">Create project</h2>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" required className="mt-4 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 text-sm" />
        <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description" rows={3} className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 text-sm" />
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button className="mt-3 rounded-xl bg-violet-500 px-4 py-2.5 text-sm">Create project</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        {projects.map(project => (
          <article key={project.id} className="rounded-2xl border border-white/8 bg-[#0e121a] p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="font-medium">{project.name}</h2><span className="text-[10px] text-emerald-300">{project.status}</span></div>
            {project.description && <p className="mt-2 text-sm text-slate-400">{project.description}</p>}
            <button onClick={() => remove(project.id)} className="mt-4 text-xs text-red-300">Delete</button>
          </article>
        ))}
      </div>
    </main>
  );
}
