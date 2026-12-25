import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const updateContent = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  source: z.string().trim().max(5000).nullable().optional(),
  angle: z.string().trim().max(5000).nullable().optional(),
  format: z.enum(["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"]).optional(),
  status: z.enum(["IDEA", "DRAFT", "READY_TO_RECORD", "RECORDED", "EDITING", "READY_TO_PUBLISH", "PUBLISHED"]).optional(),
  draft: z.string().max(50000).nullable().optional(),
  platform: z.string().trim().max(100).nullable().optional(),
  workSessionId: z.string().nullable().optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ contentId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { contentId } = await params;
  const parsed = updateContent.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid content", details: parsed.error.flatten() }, { status: 400 });
  const existing = await prisma.contentIdea.findFirst({ where: { id: contentId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Content not found" }, { status: 404 });
  if (parsed.data.workSessionId) {
    const workSession = await prisma.workSession.findFirst({ where: { id: parsed.data.workSessionId, userId: session.user.id } });
    if (!workSession) return NextResponse.json({ error: "Work session not found" }, { status: 404 });
  }
  const item = await prisma.contentIdea.update({ where: { id: contentId }, data: parsed.data });
  return NextResponse.json({ data: item });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ contentId: string }> }) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { contentId } = await params;
  const existing = await prisma.contentIdea.findFirst({ where: { id: contentId, userId: session.user.id } });
  if (!existing) return NextResponse.json({ error: "Content not found" }, { status: 404 });
  await prisma.contentIdea.delete({ where: { id: contentId } });
  return NextResponse.json({ data: { id: contentId } });
}
