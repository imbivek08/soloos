import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const sessionSchema = z.object({
  summary: z.string().trim().min(1).max(180),
  details: z.string().trim().max(10000).optional(),
  learnings: z.string().trim().max(10000).optional(),
  blockers: z.string().trim().max(10000).optional(),
  durationMin: z.number().int().min(1).max(1440).optional(),
  projectId: z.string().nullable().optional()
});

export async function GET() {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await prisma.workSession.findMany({
    where: { userId: session.user.id },
    include: { project: true },
    orderBy: { startedAt: "desc" }
  });
  return NextResponse.json({ data: items });
}

export async function POST(req: Request) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = sessionSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid work session", details: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.projectId) {
    const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const item = await prisma.workSession.create({ data: { ...parsed.data, userId: session.user.id } });
  return NextResponse.json({ data: item }, { status: 201 });
}
