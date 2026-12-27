import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { JOURNAL_CATEGORIES } from "@/lib/areas";

const sessionSchema = z.object({
  summary: z.string().trim().min(1).max(180),
  details: z.string().trim().max(10000).optional(),
  learnings: z.string().trim().max(10000).optional(),
  blockers: z.string().trim().max(10000).optional(),
  category: z.enum(JOURNAL_CATEGORIES).optional(),
  durationMin: z.number().int().min(1).max(1440).optional(),
  projectId: z.string().nullable().optional()
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { limit, offset } = parsePagination(new URL(req.url).searchParams);
  const items = await prisma.workSession.findMany({
    where: { userId: session.user.id },
    include: { project: true },
    orderBy: { startedAt: "desc" },
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: items, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = sessionSchema.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid work session", 400, parsed.error.flatten());
  if (parsed.data.projectId) {
    const project = await prisma.project.findFirst({ where: { id: parsed.data.projectId, userId: session.user.id } });
    if (!project) return jsonError("Project not found", 404);
  }
  const item = await prisma.workSession.create({ data: { ...parsed.data, userId: session.user.id } });
  return NextResponse.json({ data: item }, { status: 201 });
});
