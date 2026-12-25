import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const updateTask = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  projectId: z.string().min(1).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { taskId } = await params;
  const parsed = updateTask.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid task", details: parsed.error.flatten() }, { status: 400 });
  const existing = await prisma.task.findFirst({ where: { id: taskId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (parsed.data.projectId) {
    const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const task = await prisma.task.update({ where: { id: taskId }, data: parsed.data });
  return NextResponse.json({ data: task });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { taskId } = await params;
  const existing = await prisma.task.findFirst({ where: { id: taskId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  await prisma.task.delete({ where: { id: taskId } });
  return NextResponse.json({ data: { id: taskId } });
}
