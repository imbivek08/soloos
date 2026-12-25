import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const taskSchema = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  projectId: z.string().min(1)
});

export async function GET(req: Request) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const status = new URL(req.url).searchParams.get("status");
  const tasks = await prisma.task.findMany({
    where: {
      userId: session.user.id,
      ...(status && ["TODO", "IN_PROGRESS", "DONE"].includes(status) ? { status: status as "TODO" | "IN_PROGRESS" | "DONE" } : {})
    },
    include: { project: true },
    orderBy: [{ priority: "asc" }, { createdAt: "desc" }]
  });
  return NextResponse.json({ data: tasks });
}

export async function POST(req: Request) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = taskSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid task", details: parsed.error.flatten() }, { status: 400 });
  const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const task = await prisma.task.create({ data: { ...parsed.data, userId: session.user.id } });
  return NextResponse.json({ data: task }, { status: 201 });
}
