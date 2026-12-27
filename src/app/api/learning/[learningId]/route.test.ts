import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  learningItemFindFirst: vi.fn(),
  learningItemUpdate: vi.fn(),
  learningItemDelete: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    learningItem: {
      findFirst: mocks.learningItemFindFirst,
      update: mocks.learningItemUpdate,
      delete: mocks.learningItemDelete
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(learningId = "learn_1") {
  return { params: Promise.resolve({ learningId }) };
}

function patchLearning(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/learning/learn_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deleteLearning() {
  return new Request("http://localhost:3000/api/learning/learn_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.learningItemFindFirst.mockResolvedValue({
    id: "learn_1",
    userId: "user_123",
    status: "PLANNED",
    completedAt: null
  });
  mocks.learningItemUpdate.mockResolvedValue({ id: "learn_1", status: "PLANNED" });
  mocks.learningItemDelete.mockResolvedValue({ id: "learn_1" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/learning/:learningId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchLearning({ status: "LEARNING" }), context());

    expect(res.status).toBe(401);
    expect(mocks.learningItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    for (const body of [
      { status: "STUDYING" },
      { resourceUrl: "javascript:alert(1)" },
      { title: "   " },
      { nextAction: "x".repeat(501) }
    ]) {
      const res = await PATCH(patchLearning(body), context());
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid learning item");
    }
    expect(mocks.learningItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned learning item", async () => {
    mocks.learningItemFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchLearning({ title: "Updated" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Learning item not found");
    expect(mocks.learningItemFindFirst).toHaveBeenCalledWith({
      where: { id: "learn_1", userId: "user_123" }
    });
    expect(mocks.learningItemUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned learning item and allows clearing optional fields", async () => {
    const updated = { id: "learn_1", title: "Postgres indexes" };
    mocks.learningItemUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchLearning({
        title: "  Postgres indexes  ",
        notes: null,
        resourceUrl: null,
        nextAction: null,
        status: "LEARNING"
      }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.learningItemUpdate).toHaveBeenCalledWith({
      where: { id: "learn_1" },
      data: {
        title: "Postgres indexes",
        notes: null,
        resourceUrl: null,
        nextAction: null,
        status: "LEARNING"
      }
    });
  });

  it("stamps completedAt when marking a learning item COMPLETED", async () => {
    await PATCH(patchLearning({ status: "COMPLETED" }), context());

    expect(mocks.learningItemUpdate).toHaveBeenCalledWith({
      where: { id: "learn_1" },
      data: { status: "COMPLETED", completedAt: expect.any(Date) }
    });
  });

  it("preserves completedAt on repeated COMPLETED edits", async () => {
    const completedAt = new Date("2026-12-24T09:00:00.000Z");
    mocks.learningItemFindFirst.mockResolvedValue({
      id: "learn_1",
      userId: "user_123",
      status: "COMPLETED",
      completedAt
    });

    await PATCH(patchLearning({ status: "COMPLETED", title: "  Tweaked  " }), context());

    expect(mocks.learningItemUpdate).toHaveBeenCalledWith({
      where: { id: "learn_1" },
      data: { status: "COMPLETED", title: "Tweaked" }
    });
  });

  it("clears completedAt when moving a COMPLETED item back to PRACTICING", async () => {
    const completedAt = new Date("2026-12-24T09:00:00.000Z");
    mocks.learningItemFindFirst.mockResolvedValue({
      id: "learn_1",
      userId: "user_123",
      status: "COMPLETED",
      completedAt
    });

    await PATCH(patchLearning({ status: "PRACTICING" }), context());

    expect(mocks.learningItemUpdate).toHaveBeenCalledWith({
      where: { id: "learn_1" },
      data: { status: "PRACTICING", completedAt: null }
    });
  });

  it("returns 500 when updating fails", async () => {
    mocks.learningItemUpdate.mockRejectedValue(new Error("write failed"));

    const res = await PATCH(patchLearning({ status: "LEARNING" }), context());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});

describe("API: DELETE /api/learning/:learningId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deleteLearning(), context());

    expect(res.status).toBe(401);
    expect(mocks.learningItemFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned learning item", async () => {
    mocks.learningItemFindFirst.mockResolvedValue(null);

    const res = await DELETE(deleteLearning(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Learning item not found");
    expect(mocks.learningItemDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned learning item", async () => {
    const res = await DELETE(deleteLearning(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "learn_1" } });
    expect(mocks.learningItemDelete).toHaveBeenCalledWith({ where: { id: "learn_1" } });
  });

  it("returns 500 when deleting fails", async () => {
    mocks.learningItemDelete.mockRejectedValue(new Error("delete failed"));

    const res = await DELETE(deleteLearning(), context());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});
