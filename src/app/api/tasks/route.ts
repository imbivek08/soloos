import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { resolveCompletedAt } from "@/lib/transitions";

const taskSchema = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  projectId: z.string().min(1)
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const searchParams = new URL(req.url).searchParams;
  const status = searchParams.get("status");
  const { limit, offset } = parsePagination(searchParams);
  const tasks = await prisma.task.findMany({
    where: {
      userId: session.user.id,
      ...(status && ["TODO", "IN_PROGRESS", "DONE"].includes(status)
        ? { status: status as "TODO" | "IN_PROGRESS" | "DONE" }
        : {})
    },
    include: { project: true },
    orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: tasks, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = taskSchema.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid task", 400, parsed.error.flatten());
  const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
  if (!project) return jsonError("Project not found", 404);
  const completedAt = resolveCompletedAt(parsed.data.status, null, new Date());
  const task = await prisma.task.create({
    data: {
      ...parsed.data,
      ...(completedAt ? { completedAt } : {}),
      userId: session.user.id
    }
  });
  return NextResponse.json({ data: task }, { status: 201 });
});
