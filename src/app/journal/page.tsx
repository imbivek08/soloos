"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Session = { id: string; summary: string; details?: string | null; learnings?: string | null; blockers?: string | null; startedAt: string };

export default function JournalPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");

  async function load() {
    const res = await fetch("/api/sessions");
    if (res.status === 401) location.assign("/sign-in");
    setSessions((await res.json()).data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ summary, details }) });
    setSummary("");
    setDetails("");
    await load();
  }

  async function remove(id: string) {
    await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <Link href="/" className="text-xs text-violet-300">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-semibold">Development journal</h1>
      <form onSubmit={create} className="mt-6 rounded-2xl border border-white/8 bg-[#0e121a] p-5">
        <input value={summary} onChange={e => setSummary(e.target.value)} required placeholder="What moved forward?" className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 text-sm" />
        <textarea value={details} onChange={e => setDetails(e.target.value)} placeholder="What did you build, fix, or learn?" rows={5} className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 text-sm" />
        <button className="mt-3 rounded-xl bg-violet-500 px-4 py-2.5 text-sm">Record session</button>
      </form>
      <div className="mt-5 space-y-3">
        {sessions.map(item => (
          <article key={item.id} className="rounded-xl border border-white/8 bg-[#0e121a] p-4">
            <div className="flex items-start justify-between gap-3"><h2 className="text-sm font-medium">{item.summary}</h2><button onClick={() => remove(item.id)} className="text-xs text-red-300">Delete</button></div>
            {item.details && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-400">{item.details}</p>}
          </article>
        ))}
      </div>
    </main>
  );
}
