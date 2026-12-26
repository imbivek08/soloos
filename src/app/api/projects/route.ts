import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { PROJECT_KINDS } from "@/lib/areas";

const createProject = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(5000).optional(),
  repoUrl: z.string().url().max(2048).optional().or(z.literal("")),
  kind: z.enum(PROJECT_KINDS).optional(),
  clientName: z.string().trim().min(1).max(120).optional()
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { limit, offset } = parsePagination(new URL(req.url).searchParams);
  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { tasks: true, sessions: true } } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: projects, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = createProject.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid project", 400, parsed.error.flatten());
  const project = await prisma.project.create({
    data: { ...parsed.data, repoUrl: parsed.data.repoUrl || null, userId: session.user.id }
  });
  return NextResponse.json({ data: project }, { status: 201 });
});
