"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Idea = { id: string; title: string; status: string; format: string; draft?: string | null };

export default function ContentPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [title, setTitle] = useState("");

  async function load() {
    const res = await fetch("/api/content");
    if (res.status === 401) location.assign("/sign-in");
    setIdeas((await res.json()).data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    await fetch("/api/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    setTitle("");
    await load();
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/content/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    await load();
  }

  async function remove(id: string) {
    await fetch(`/api/content/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <Link href="/" className="text-xs text-violet-300">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-semibold">Content studio</h1>
      <form onSubmit={create} className="mt-6 flex gap-3 rounded-2xl border border-white/8 bg-[#0e121a] p-4">
        <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="Content idea" className="flex-1 rounded-xl border border-white/10 bg-[#090b10] px-3 py-2.5 text-sm" />
        <button className="rounded-xl bg-violet-500 px-4 py-2.5 text-sm">Add idea</button>
      </form>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {ideas.map(idea => (
          <article key={idea.id} className="rounded-xl border border-white/8 bg-[#0e121a] p-4">
            <div className="flex items-start justify-between gap-3"><h2 className="text-sm font-medium">{idea.title}</h2><button onClick={() => remove(idea.id)} className="text-xs text-red-300">Delete</button></div>
            <select value={idea.status} onChange={e => updateStatus(idea.id, e.target.value)} className="mt-4 rounded-lg border border-white/10 bg-[#090b10] px-2 py-1 text-xs">
              {["IDEA","DRAFT","READY_TO_RECORD","RECORDED","EDITING","READY_TO_PUBLISH","PUBLISHED"].map(status => <option key={status} value={status}>{status.replaceAll("_"," ")}</option>)}
            </select>
          </article>
        ))}
      </div>
    </main>
  );
}
