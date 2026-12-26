import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { JOURNAL_CATEGORIES } from "@/lib/areas";

const updateSession = z.object({
  summary: z.string().trim().min(1).max(180).optional(),
  details: z.string().trim().max(10000).nullable().optional(),
  learnings: z.string().trim().max(10000).nullable().optional(),
  blockers: z.string().trim().max(10000).nullable().optional(),
  category: z.enum(JOURNAL_CATEGORIES).optional(),
  durationMin: z.number().int().min(1).max(1440).nullable().optional(),
  projectId: z.string().nullable().optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ sessionId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { sessionId } = await params;
    const parsed = updateSession.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid work session", 400, parsed.error.flatten());
    const existing = await prisma.workSession.findFirst({ where: { id: sessionId, userId: session.user.id } });
    if (!existing) return jsonError("Work session not found", 404);
    if (parsed.data.projectId) {
      const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
      if (!project) return jsonError("Project not found", 404);
    }
    const item = await prisma.workSession.update({ where: { id: sessionId }, data: parsed.data });
    return NextResponse.json({ data: item });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ sessionId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { sessionId } = await params;
    const existing = await prisma.workSession.findFirst({ where: { id: sessionId, userId: session.user.id } });
    if (!existing) return jsonError("Work session not found", 404);
    await prisma.workSession.delete({ where: { id: sessionId } });
    return NextResponse.json({ data: { id: sessionId } });
  }
);
