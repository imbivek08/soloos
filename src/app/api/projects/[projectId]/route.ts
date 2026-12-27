import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { PROJECT_KINDS } from "@/lib/areas";

const updateProject = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  repoUrl: z.string().url().max(2048).nullable().optional(),
  kind: z.enum(PROJECT_KINDS).optional(),
  clientName: z.string().trim().min(1).max(120).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ projectId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { projectId } = await params;
    const parsed = updateProject.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid project", 400, parsed.error.flatten());
    const existing = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } });
    if (!existing) return jsonError("Project not found", 404);
    const project = await prisma.project.update({ where: { id: projectId }, data: parsed.data });
    return NextResponse.json({ data: project });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ projectId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { projectId } = await params;
    const existing = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } });
    if (!existing) return jsonError("Project not found", 404);
    await prisma.project.delete({ where: { id: projectId } });
    return NextResponse.json({ data: { id: projectId } });
  }
);
