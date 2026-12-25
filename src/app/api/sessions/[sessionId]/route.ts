import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const updateSession = z.object({
  summary: z.string().trim().min(1).max(180).optional(),
  details: z.string().trim().max(10000).nullable().optional(),
  learnings: z.string().trim().max(10000).nullable().optional(),
  blockers: z.string().trim().max(10000).nullable().optional(),
  durationMin: z.number().int().min(1).max(1440).nullable().optional(),
  projectId: z.string().nullable().optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  const parsed = updateSession.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid work session", details: parsed.error.flatten() }, { status: 400 });
  const existing = await prisma.workSession.findFirst({ where: { id: sessionId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Work session not found" }, { status: 404 });
  if (parsed.data.projectId) {
    const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const item = await prisma.workSession.update({ where: { id: sessionId }, data: parsed.data });
  return NextResponse.json({ data: item });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  const existing = await prisma.workSession.findFirst({ where: { id: sessionId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Work session not found" }, { status: 404 });
  await prisma.workSession.delete({ where: { id: sessionId } });
  return NextResponse.json({ data: { id: sessionId } });
}
