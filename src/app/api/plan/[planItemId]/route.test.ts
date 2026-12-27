import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  dailyPlanItemFindFirst: vi.fn(),
  dailyPlanItemUpdate: vi.fn(),
  dailyPlanItemDelete: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    dailyPlanItem: {
      findFirst: mocks.dailyPlanItemFindFirst,
      update: mocks.dailyPlanItemUpdate,
      delete: mocks.dailyPlanItemDelete
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(planItemId = "plan_1") {
  return { params: Promise.resolve({ planItemId }) };
}

function patchPlanItem(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/plan/plan_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deletePlanItem() {
  return new Request("http://localhost:3000/api/plan/plan_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.dailyPlanItemFindFirst.mockResolvedValue({
    id: "plan_1",
    userId: "user_123",
    status: "TODO",
    completedAt: null
  });
  mocks.dailyPlanItemUpdate.mockResolvedValue({ id: "plan_1", status: "TODO" });
  mocks.dailyPlanItemDelete.mockResolvedValue({ id: "plan_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/plan/:planItemId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchPlanItem({ status: "DONE" }), context());

    expect(res.status).toBe(401);
    expect(mocks.dailyPlanItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    for (const body of [
      { status: "DOING" },
      { area: "BUSY" },
      { date: "2026-02-31" },
      { title: "   " },
      { resourceUrl: "javascript:alert(1)" },
      { resourceUrl: "ftp://example.com/file" },
      { resourceUrl: "not a url" }
    ]) {
      const res = await PATCH(patchPlanItem(body), context());
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid plan item");
    }
    expect(mocks.dailyPlanItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned plan item", async () => {
    mocks.dailyPlanItemFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchPlanItem({ title: "Updated" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Plan item not found");
    expect(mocks.dailyPlanItemFindFirst).toHaveBeenCalledWith({
      where: { id: "plan_1", userId: "user_123" }
    });
    expect(mocks.dailyPlanItemUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when linking an unowned project", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchPlanItem({ projectId: "proj_other" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_other", userId: "user_123" }
    });
    expect(mocks.dailyPlanItemUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned plan block and allows clearing the project link", async () => {
    const updated = { id: "plan_1", title: "Renamed" };
    mocks.dailyPlanItemUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchPlanItem({
        title: "  Renamed  ",
        area: "LEARNING",
        date: "2026-12-27",
        projectId: null
      }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.dailyPlanItemUpdate).toHaveBeenCalledWith({
      where: { id: "plan_1" },
      data: { title: "Renamed", area: "LEARNING", date: "2026-12-27", projectId: null }
    });
  });

  it("updates and clears an optional resource link", async () => {
    await PATCH(
      patchPlanItem({ resourceUrl: "https://example.com/article" }),
      context()
    );

    expect(mocks.dailyPlanItemUpdate).toHaveBeenCalledWith({
      where: { id: "plan_1" },
      data: { resourceUrl: "https://example.com/article" }
    });

    await PATCH(patchPlanItem({ resourceUrl: null }), context());

    expect(mocks.dailyPlanItemUpdate).toHaveBeenLastCalledWith({
      where: { id: "plan_1" },
      data: { resourceUrl: null }
    });
  });

  it("stamps completedAt when marking a plan block DONE", async () => {
    await PATCH(patchPlanItem({ status: "DONE" }), context());

    expect(mocks.dailyPlanItemUpdate).toHaveBeenCalledWith({
      where: { id: "plan_1" },
      data: { status: "DONE", completedAt: expect.any(Date) }
    });
  });

  it("preserves completedAt on repeated DONE edits", async () => {
    const completedAt = new Date("2026-12-24T09:00:00.000Z");
    mocks.dailyPlanItemFindFirst.mockResolvedValue({
      id: "plan_1",
      userId: "user_123",
      status: "DONE",
      completedAt
    });

    await PATCH(patchPlanItem({ status: "DONE", title: "  Tweaked  " }), context());

    expect(mocks.dailyPlanItemUpdate).toHaveBeenCalledWith({
      where: { id: "plan_1" },
      data: { status: "DONE", title: "Tweaked" }
    });
  });

  it("clears completedAt when reopening a DONE plan block", async () => {
    const completedAt = new Date("2026-12-24T09:00:00.000Z");
    mocks.dailyPlanItemFindFirst.mockResolvedValue({
      id: "plan_1",
      userId: "user_123",
      status: "DONE",
      completedAt
    });

    await PATCH(patchPlanItem({ status: "TODO" }), context());

    expect(mocks.dailyPlanItemUpdate).toHaveBeenCalledWith({
      where: { id: "plan_1" },
      data: { status: "TODO", completedAt: null }
    });
  });

  it("returns 500 when updating fails", async () => {
    mocks.dailyPlanItemUpdate.mockRejectedValue(new Error("write failed"));

    const res = await PATCH(patchPlanItem({ status: "DONE" }), context());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});

describe("API: DELETE /api/plan/:planItemId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deletePlanItem(), context());

    expect(res.status).toBe(401);
    expect(mocks.dailyPlanItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned plan item", async () => {
    mocks.dailyPlanItemFindFirst.mockResolvedValue(null);

    const res = await DELETE(deletePlanItem(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Plan item not found");
    expect(mocks.dailyPlanItemDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned plan block", async () => {
    const res = await DELETE(deletePlanItem(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "plan_1" } });
    expect(mocks.dailyPlanItemDelete).toHaveBeenCalledWith({ where: { id: "plan_1" } });
  });

  it("returns 500 when deleting fails", async () => {
    mocks.dailyPlanItemDelete.mockRejectedValue(new Error("delete failed"));

    const res = await DELETE(deletePlanItem(), context());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});
