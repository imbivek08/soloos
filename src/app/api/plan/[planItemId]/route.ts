import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, withRouteErrorHandling } from "@/lib/api";
import { PLAN_AREAS } from "@/lib/areas";
import { isValidDateKey } from "@/lib/plan";
import { resolvePlanCompletedAt } from "@/lib/transitions";
import { isHttpUrl } from "@/lib/url";

const resourceUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Resource URL must use http or https" });

const updatePlanItem = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  area: z.enum(PLAN_AREAS).optional(),
  date: z.string().refine(isValidDateKey, { message: "Use a YYYY-MM-DD date" }).optional(),
  status: z.enum(["TODO", "DONE"]).optional(),
  resourceUrl: resourceUrlSchema.nullable().optional(),
  projectId: z.string().trim().min(1).nullable().optional()
});

export const PATCH = withRouteErrorHandling(
  async (req: Request, { params }: { params: Promise<{ planItemId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { planItemId } = await params;
    const parsed = updatePlanItem.safeParse(await req.json());
    if (!parsed.success) return jsonError("Invalid plan item", 400, parsed.error.flatten());
    const existing = await prisma.dailyPlanItem.findFirst({
      where: { id: planItemId, userId: session.user.id }
    });
    if (!existing) return jsonError("Plan item not found", 404);
    if (parsed.data.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: parsed.data.projectId, userId: session.user.id }
      });
      if (!project) return jsonError("Project not found", 404);
    }
    const data: z.infer<typeof updatePlanItem> & { completedAt?: Date | null } = { ...parsed.data };
    const completedAt = resolvePlanCompletedAt(
      parsed.data.status,
      existing ? { status: existing.status, completedAt: existing.completedAt } : null,
      new Date()
    );
    if (completedAt !== undefined) data.completedAt = completedAt;
    const item = await prisma.dailyPlanItem.update({ where: { id: planItemId }, data });
    return NextResponse.json({ data: item });
  }
);

export const DELETE = withRouteErrorHandling(
  async (_req: Request, { params }: { params: Promise<{ planItemId: string }> }) => {
    const session = await requireSession();
    if (!session) return jsonError("Unauthorized", 401);
    const { planItemId } = await params;
    const existing = await prisma.dailyPlanItem.findFirst({
      where: { id: planItemId, userId: session.user.id }
    });
    if (!existing) return jsonError("Plan item not found", 404);
    await prisma.dailyPlanItem.delete({ where: { id: planItemId } });
    return NextResponse.json({ data: { id: planItemId } });
  }
);
