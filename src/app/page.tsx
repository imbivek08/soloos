import { prisma } from "@/lib/prisma";
import { Dashboard } from "@/components/dashboard";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/auth-server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await requireSession();
  if (!session) redirect("/sign-in");
  const userId = session.user.id;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [
    projects,
    tasks,
    sessions,
    ideas,
    projectCount,
    openTaskCount,
    inProgressCount,
    workSessionCount,
    contentIdeaCount,
    todaySessionCount,
    todayDoneCount,
    todayIdeaCount
  ] = await Promise.all([
    prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { _count: { select: { tasks: true } } }
    }),
    prisma.task.findMany({
      where: { userId, status: { not: "DONE" } },
      include: { project: true },
      orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
      take: 6
    }),
    prisma.workSession.findMany({
      where: { userId },
      include: { project: true },
      orderBy: { startedAt: "desc" },
      take: 4
    }),
    prisma.contentIdea.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 5
    }),
    prisma.project.count({ where: { userId } }),
    prisma.task.count({ where: { userId, status: { not: "DONE" } } }),
    prisma.task.count({ where: { userId, status: "IN_PROGRESS" } }),
    prisma.workSession.count({ where: { userId } }),
    prisma.contentIdea.count({ where: { userId } }),
    prisma.workSession.count({ where: { userId, startedAt: { gte: startOfDay } } }),
    prisma.task.count({ where: { userId, status: "DONE", updatedAt: { gte: startOfDay } } }),
    prisma.contentIdea.count({ where: { userId, createdAt: { gte: startOfDay } } })
  ]);

  return (
    <AppShell user={{ name: session.user.name, email: session.user.email }}>
      <Dashboard
        name={session.user.name}
        projects={projects.map(project => ({
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
          taskCount: project._count.tasks
        }))}
        tasks={tasks.map(task => ({
          id: task.id,
          title: task.title,
          status: task.status,
          priority: task.priority,
          project: task.project.name
        }))}
        sessions={sessions.map(item => ({
          id: item.id,
          summary: item.summary,
          project: item.project?.name ?? "Personal",
          date: item.startedAt.toLocaleDateString()
        }))}
        ideas={ideas.map(idea => ({
          id: idea.id,
          title: idea.title,
          format: idea.format,
          status: idea.status
        }))}
        stats={{
          projects: projectCount,
          openTasks: openTaskCount,
          inProgress: inProgressCount,
          workSessions: workSessionCount,
          contentIdeas: contentIdeaCount
        }}
        today={{
          sessions: todaySessionCount,
          tasksDone: todayDoneCount,
          ideas: todayIdeaCount
        }}
      />
    </AppShell>
  );
}
