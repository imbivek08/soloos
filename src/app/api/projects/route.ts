import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const createProject = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(5000).optional(),
  repoUrl: z.string().url().max(2048).optional().or(z.literal(""))
});

export async function GET() {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { tasks: true, sessions: true } } },
    orderBy: { updatedAt: "desc" }
  });
  return NextResponse.json({ data: projects });
}

export async function POST(req: Request) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = createProject.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid project", details: parsed.error.flatten() }, { status: 400 });
  const project = await prisma.project.create({
    data: { ...parsed.data, repoUrl: parsed.data.repoUrl || null, userId: session.user.id }
  });
  return NextResponse.json({ data: project }, { status: 201 });
}
