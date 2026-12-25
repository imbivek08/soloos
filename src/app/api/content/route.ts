import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";

const contentSchema = z.object({
  title: z.string().trim().min(1).max(180),
  source: z.string().trim().max(5000).optional(),
  angle: z.string().trim().max(5000).optional(),
  format: z.enum(["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"]).optional(),
  status: z.enum(["IDEA", "DRAFT", "READY_TO_RECORD", "RECORDED", "EDITING", "READY_TO_PUBLISH", "PUBLISHED"]).optional(),
  draft: z.string().max(50000).optional(),
  platform: z.string().trim().max(100).optional(),
  workSessionId: z.string().nullable().optional()
});

export async function GET() {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await prisma.contentIdea.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" }
  });
  return NextResponse.json({ data: items });
}

export async function POST(req: Request) {
  const session = await requireSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = contentSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid content", details: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.workSessionId) {
    const workSession = await prisma.workSession.findFirst({ where: { id: parsed.data.workSessionId, userId: session.user.id } });
    if (!workSession) return NextResponse.json({ error: "Work session not found" }, { status: 404 });
  }
  const item = await prisma.contentIdea.create({ data: { ...parsed.data, userId: session.user.id } });
  return NextResponse.json({ data: item }, { status: 201 });
}
