import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { LEARNING_STATUSES } from "@/lib/areas";
import { resolveLearningCompletedAt } from "@/lib/transitions";
import { isHttpUrl } from "@/lib/url";

const resourceUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Resource URL must use http or https" });

const updateLearningItem = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
  resourceUrl: resourceUrlSchema.nullable().optional(),
  nextAction: z.string().trim().max(500).nullable().optional(),
  status: z.enum(LEARNING_STATUSES).optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ learningId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { learningId } = await params;
    const parsed = updateLearningItem.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid learning item", 400, parsed.error.flatten());
    const existing = await prisma.learningItem.findFirst({
      where: { id: learningId, userId: session.user.id }
    });
    if (!existing) return jsonError("Learning item not found", 404);
    const data: z.infer<typeof updateLearningItem> & { completedAt?: Date | null } = {
      ...parsed.data
    };
    const completedAt = resolveLearningCompletedAt(
      parsed.data.status,
      existing ? { status: existing.status, completedAt: existing.completedAt } : null,
      new Date()
    );
    if (completedAt !== undefined) data.completedAt = completedAt;
    const item = await prisma.learningItem.update({ where: { id: learningId }, data });
    return NextResponse.json({ data: item });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ learningId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { learningId } = await params;
    const existing = await prisma.learningItem.findFirst({
      where: { id: learningId, userId: session.user.id }
    });
    if (!existing) return jsonError("Learning item not found", 404);
    await prisma.learningItem.delete({ where: { id: learningId } });
    return NextResponse.json({ data: { id: learningId } });
  }
);
