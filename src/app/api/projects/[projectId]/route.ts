import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const updateProject = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  repoUrl: z.string().url().max(2048).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await params;
  const parsed = updateProject.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid project", details: parsed.error.flatten() }, { status: 400 });
  const existing = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const project = await prisma.project.update({ where: { id: projectId }, data: parsed.data });
  return NextResponse.json({ data: project });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await params;
  const existing = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  await prisma.project.delete({ where: { id: projectId } });
  return NextResponse.json({ data: { id: projectId } });
}
