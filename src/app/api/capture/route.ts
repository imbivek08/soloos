import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { captureSchema } from "@/lib/capture";

export async function POST(req: Request) {
  try {
    const authSession = await requireSession();
    if (!authSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = authSession.user.id;
    const parsed = captureSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid capture" }, { status: 400 });
    const { text, kind, projectId } = parsed.data;

    // Validate an explicitly chosen project before creating any record.
    let project: { id: string } | null = null;
    if (projectId) {
      project = await prisma.project.findFirst({ where: { id: projectId, userId } });
      if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (kind === "CONTENT_IDEA") {
      const item = await prisma.contentIdea.create({
        data: { title: text.slice(0, 120), source: text, format: "SHORT_VIDEO", status: "IDEA", userId }
      });
      return NextResponse.json({ id: item.id, type: "content" }, { status: 201 });
    }

    if (kind === "TASK") {
      const targetProject =
        project ??
        (await prisma.project.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } }));
      if (!targetProject) return NextResponse.json({ error: "Create a project before capturing a task" }, { status: 409 });
      const item = await prisma.task.create({
        data: { title: text.slice(0, 180), description: text, projectId: targetProject.id, userId }
      });
      return NextResponse.json({ id: item.id, type: "task" }, { status: 201 });
    }

    const workSession = await prisma.workSession.create({
      data: {
        summary: text.slice(0, 180),
        details: kind === "WORK_NOTE" ? text : undefined,
        learnings: kind === "LEARNING" ? text : undefined,
        category: kind === "LEARNING" ? "LEARNING" : "BUILD",
        ...(project ? { projectId: project.id } : {}),
        userId
      }
    });
    return NextResponse.json({ id: workSession.id, type: "work-session" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to save capture" }, { status: 500 });
  }
}
