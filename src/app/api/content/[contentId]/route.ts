import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { resolvePublishedAt } from "@/lib/transitions";
import { isHttpUrl } from "@/lib/url";

const publishedUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Published URL must use http or https" });

const updateContent = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  source: z.string().trim().max(5000).nullable().optional(),
  angle: z.string().trim().max(5000).nullable().optional(),
  format: z.enum(["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"]).optional(),
  status: z.enum(["IDEA", "DRAFT", "READY_TO_RECORD", "RECORDED", "EDITING", "READY_TO_PUBLISH", "PUBLISHED"]).optional(),
  draft: z.string().max(50000).nullable().optional(),
  platform: z.string().trim().max(100).nullable().optional(),
  publishedUrl: publishedUrlSchema.nullable().optional(),
  workSessionId: z.string().nullable().optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ contentId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { contentId } = await params;
    const parsed = updateContent.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid content", 400, parsed.error.flatten());
    const existing = await prisma.contentIdea.findFirst({ where: { id: contentId, userId: session.user.id } });
    if (!existing) return jsonError("Content not found", 404);
    if (parsed.data.workSessionId) {
      const workSession = await prisma.workSession.findFirst({
        where: { id: parsed.data.workSessionId, userId: session.user.id }
      });
      if (!workSession) return jsonError("Work session not found", 404);
    }
    const data: z.infer<typeof updateContent> & { publishedAt?: Date | null } = { ...parsed.data };
    const publishedAt = resolvePublishedAt(
      parsed.data.status,
      existing ? { status: existing.status, publishedAt: existing.publishedAt } : null,
      new Date()
    );
    if (publishedAt !== undefined) data.publishedAt = publishedAt;
    const item = await prisma.contentIdea.update({ where: { id: contentId }, data });
    return NextResponse.json({ data: item });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ contentId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { contentId } = await params;
    const existing = await prisma.contentIdea.findFirst({ where: { id: contentId, userId: session.user.id } });
    if (!existing) return jsonError("Content not found", 404);
    await prisma.contentIdea.delete({ where: { id: contentId } });
    return NextResponse.json({ data: { id: contentId } });
  }
);
