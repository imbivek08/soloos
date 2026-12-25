import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { resolveCompletedAt } from "@/lib/transitions";

const updateTask = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  projectId: z.string().min(1).optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ taskId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { taskId } = await params;
    const parsed = updateTask.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid task", 400, parsed.error.flatten());
    const existing = await prisma.task.findFirst({ where: { id: taskId, userId: session.user.id } });
    if (!existing) return jsonError("Task not found", 404);
    if (parsed.data.projectId) {
      const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
      if (!project) return jsonError("Project not found", 404);
    }
    const data: z.infer<typeof updateTask> & { completedAt?: Date | null } = { ...parsed.data };
    const completedAt = resolveCompletedAt(
      parsed.data.status,
      existing ? { status: existing.status, completedAt: existing.completedAt } : null,
      new Date()
    );
    if (completedAt !== undefined) data.completedAt = completedAt;
    const task = await prisma.task.update({ where: { id: taskId }, data });
    return NextResponse.json({ data: task });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ taskId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { taskId } = await params;
    const existing = await prisma.task.findFirst({ where: { id: taskId, userId: session.user.id } });
    if (!existing) return jsonError("Task not found", 404);
    await prisma.task.delete({ where: { id: taskId } });
    return NextResponse.json({ data: { id: taskId } });
  }
);
