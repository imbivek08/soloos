import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { LEARNING_STATUSES } from "@/lib/areas";
import { resolveLearningCompletedAt } from "@/lib/transitions";
import { isHttpUrl } from "@/lib/url";

const resourceUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Resource URL must use http or https" });

const createLearningItem = z.object({
  title: z.string().trim().min(1).max(180),
  notes: z.string().trim().max(10000).optional(),
  resourceUrl: resourceUrlSchema.optional(),
  nextAction: z.string().trim().max(500).optional(),
  status: z.enum(LEARNING_STATUSES).optional()
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { limit, offset } = parsePagination(new URL(req.url).searchParams);
  const items = await prisma.learningItem.findMany({
    where: { userId: session.user.id },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: items, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = createLearningItem.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid learning item", 400, parsed.error.flatten());
  const completedAt = resolveLearningCompletedAt(parsed.data.status, null, new Date());
  const item = await prisma.learningItem.create({
    data: {
      ...parsed.data,
      ...(completedAt ? { completedAt } : {}),
      userId: session.user.id
    }
  });
  return NextResponse.json({ data: item }, { status: 201 });
});
