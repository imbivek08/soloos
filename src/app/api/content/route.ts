import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { resolvePublishedAt } from "@/lib/transitions";
import { isHttpUrl } from "@/lib/url";

const publishedUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Published URL must use http or https" });

const contentSchema = z.object({
  title: z.string().trim().min(1).max(180),
  source: z.string().trim().max(5000).optional(),
  angle: z.string().trim().max(5000).optional(),
  format: z.enum(["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"]).optional(),
  status: z
    .enum(["IDEA", "DRAFT", "READY_TO_RECORD", "RECORDED", "EDITING", "READY_TO_PUBLISH", "PUBLISHED"])
    .optional(),
  draft: z.string().max(50000).optional(),
  platform: z.string().trim().max(100).optional(),
  publishedUrl: publishedUrlSchema.optional(),
  workSessionId: z.string().nullable().optional()
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { limit, offset } = parsePagination(new URL(req.url).searchParams);
  const items = await prisma.contentIdea.findMany({
    where: { userId: session.user.id },
    include: { workSession: { select: { id: true, summary: true } } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: items, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = contentSchema.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid content", 400, parsed.error.flatten());
  if (parsed.data.workSessionId) {
    const workSession = await prisma.workSession.findFirst({
      where: { id: parsed.data.workSessionId, userId: session.user.id }
    });
    if (!workSession) return jsonError("Work session not found", 404);
  }
  const publishedAt = resolvePublishedAt(parsed.data.status, null, new Date());
  const item = await prisma.contentIdea.create({
    data: {
      ...parsed.data,
      ...(publishedAt ? { publishedAt } : {}),
      userId: session.user.id
    }
  });
  return NextResponse.json({ data: item }, { status: 201 });
});
