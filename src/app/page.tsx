import { prisma } from "@/lib/prisma";
import { Dashboard } from "@/components/dashboard";
import { requireSession } from "@/lib/auth-server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const userId = session.user.id;

  const [projects, tasks, sessions, ideas] = await Promise.all([
    prisma.project.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 5, include: { _count: { select: { tasks: true } } } }),
    prisma.task.findMany({ where: { userId, status: { not: "DONE" } }, include: { project: true }, orderBy: [{ priority: "asc" }, { createdAt: "desc" }], take: 6 }),
    prisma.workSession.findMany({ where: { userId }, include: { project: true }, orderBy: { startedAt: "desc" }, take: 4 }),
    prisma.contentIdea.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 5 })
  ]);

  return <Dashboard
    name={session.user.name}
    email={session.user.email}
    projects={projects.map(p => ({ id: p.id, name: p.name, status: p.status, taskCount: p._count.tasks }))}
    tasks={tasks.map(t => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, project: t.project.name }))}
    sessions={sessions.map(s => ({ id: s.id, summary: s.summary, project: s.project?.name ?? "Personal", date: s.startedAt.toLocaleDateString() }))}
    ideas={ideas.map(i => ({ id: i.id, title: i.title, format: i.format, status: i.status }))}
  />;
}
