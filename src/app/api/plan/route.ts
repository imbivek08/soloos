import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-server";
import { jsonError, parsePagination, withRouteErrorHandling } from "@/lib/api";
import { PLAN_AREAS } from "@/lib/areas";
import { isValidDateKey } from "@/lib/plan";
import { isHttpUrl } from "@/lib/url";

const dateKeySchema = z.string().refine(isValidDateKey, { message: "Use a YYYY-MM-DD date" });

const resourceUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(isHttpUrl, { message: "Resource URL must use http or https" });

const createPlanItem = z.object({
  title: z.string().trim().min(1).max(180),
  area: z.enum(PLAN_AREAS),
  date: dateKeySchema,
  resourceUrl: resourceUrlSchema.optional(),
  projectId: z.string().trim().min(1).nullable().optional()
});

export const GET = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const searchParams = new URL(req.url).searchParams;
  const { limit, offset } = parsePagination(searchParams);
  const date = searchParams.get("date");
  const before = searchParams.get("before");
  const statusParam = searchParams.get("status");

  if (date && before) return jsonError("Use either date or before", 400);
  if (date !== null && !isValidDateKey(date)) return jsonError("Invalid date", 400);
  if (before !== null && !isValidDateKey(before)) return jsonError("Invalid date", 400);
  if (statusParam !== null && statusParam !== "TODO" && statusParam !== "DONE") {
    return jsonError("Invalid status", 400);
  }

  const where: { userId: string; date?: string | { lt: string }; status?: "TODO" | "DONE" } = {
    userId: session.user.id
  };
  if (date) where.date = date;
  if (before) where.date = { lt: before };
  if (statusParam) where.status = statusParam;

  const items = await prisma.dailyPlanItem.findMany({
    where,
    include: { project: { select: { id: true, name: true, kind: true } } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    take: limit,
    skip: offset
  });
  return NextResponse.json({ data: items, meta: { limit, offset } });
});

export const POST = withRouteErrorHandling(async (req: Request) => {
  const session = await requireSession();
  if (!session) return jsonError("Unauthorized", 401);
  const parsed = createPlanItem.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid plan item", 400, parsed.error.flatten());
  if (parsed.data.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: parsed.data.projectId, userId: session.user.id }
    });
    if (!project) return jsonError("Project not found", 404);
  }
  const { projectId, ...rest } = parsed.data;
  const item = await prisma.dailyPlanItem.create({
    data: { ...rest, projectId: projectId ?? null, userId: session.user.id }
  });
  return NextResponse.json({ data: item }, { status: 201 });
});
