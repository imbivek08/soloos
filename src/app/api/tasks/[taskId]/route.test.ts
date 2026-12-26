import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  taskFindFirst: vi.fn(),
  taskUpdate: vi.fn(),
  taskDelete: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    task: {
      findFirst: mocks.taskFindFirst,
      update: mocks.taskUpdate,
      delete: mocks.taskDelete
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(taskId = "task_1") {
  return { params: Promise.resolve({ taskId }) };
}

function patchTask(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/tasks/task_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deleteTask() {
  return new Request("http://localhost:3000/api/tasks/task_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.taskFindFirst.mockResolvedValue({
    id: "task_1",
    userId: "user_123",
    status: "TODO",
    completedAt: null
  });
  mocks.taskUpdate.mockResolvedValue({ id: "task_1", status: "DONE" });
  mocks.taskDelete.mockResolvedValue({ id: "task_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/tasks/:taskId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchTask({ status: "DONE" }), context());

    expect(res.status).toBe(401);
    expect(mocks.taskFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    const res = await PATCH(patchTask({ priority: 0, status: "BLOCKED" }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid task");
    expect(mocks.taskFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned task", async () => {
    mocks.taskFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchTask({ status: "DONE" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Task not found");
    expect(mocks.taskUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when moving a task to an unowned project", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchTask({ projectId: "proj_other" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_other", userId: "user_123" }
    });
    expect(mocks.taskUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned task without checking projects when projectId is unchanged", async () => {
    const updated = { id: "task_1", title: "Ship it", status: "DONE" };
    mocks.taskUpdate.mockResolvedValue(updated);

    const res = await PATCH(patchTask({ title: "  Ship it  ", status: "DONE" }), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.taskUpdate).toHaveBeenCalledWith({
      where: { id: "task_1" },
      data: { title: "Ship it", status: "DONE", completedAt: expect.any(Date) }
    });
  });

  it("verifies project ownership when moving a task", async () => {
    const res = await PATCH(patchTask({ projectId: "proj_1", priority: 1 }), context());

    expect(res.status).toBe(200);
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_1", userId: "user_123" }
    });
    expect(mocks.taskUpdate).toHaveBeenCalledWith({
      where: { id: "task_1" },
      data: { projectId: "proj_1", priority: 1 }
    });
  });

  it("keeps the original completedAt when an already-done task is updated", async () => {
    const completedAt = new Date("2026-12-20T09:00:00.000Z");
    mocks.taskFindFirst.mockResolvedValue({
      id: "task_1",
      userId: "user_123",
      status: "DONE",
      completedAt
    });

    const res = await PATCH(patchTask({ status: "DONE", title: "  Renamed  " }), context());

    expect(res.status).toBe(200);
    expect(mocks.taskUpdate).toHaveBeenCalledWith({
      where: { id: "task_1" },
      data: { title: "Renamed", status: "DONE" }
    });
  });

  it("clears completedAt when a done task is reopened", async () => {
    const completedAt = new Date("2026-12-20T09:00:00.000Z");
    mocks.taskFindFirst.mockResolvedValue({
      id: "task_1",
      userId: "user_123",
      status: "DONE",
      completedAt
    });

    await PATCH(patchTask({ status: "IN_PROGRESS" }), context());

    expect(mocks.taskUpdate).toHaveBeenCalledWith({
      where: { id: "task_1" },
      data: { status: "IN_PROGRESS", completedAt: null }
    });
  });

  it("leaves completedAt untouched on edits that omit status", async () => {
    const completedAt = new Date("2026-12-20T09:00:00.000Z");
    mocks.taskFindFirst.mockResolvedValue({
      id: "task_1",
      userId: "user_123",
      status: "DONE",
      completedAt
    });

    await PATCH(patchTask({ priority: 2 }), context());

    expect(mocks.taskUpdate).toHaveBeenCalledWith({
      where: { id: "task_1" },
      data: { priority: 2 }
    });
  });
});

describe("API: DELETE /api/tasks/:taskId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deleteTask(), context());

    expect(res.status).toBe(401);
    expect(mocks.taskDelete).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned task", async () => {
    mocks.taskFindFirst.mockResolvedValue(null);

    const res = await DELETE(deleteTask(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Task not found");
    expect(mocks.taskDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned task", async () => {
    const res = await DELETE(deleteTask(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "task_1" } });
    expect(mocks.taskDelete).toHaveBeenCalledWith({ where: { id: "task_1" } });
  });
});
