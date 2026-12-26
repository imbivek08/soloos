import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  taskFindMany: vi.fn(),
  taskCreate: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    task: {
      findMany: mocks.taskFindMany,
      create: mocks.taskCreate
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { GET, POST } from "./route";

function postTask(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.taskFindMany.mockResolvedValue([]);
  mocks.taskCreate.mockResolvedValue({ id: "task_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/tasks", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/tasks"));

    expect(res.status).toBe(401);
    expect(mocks.taskFindMany).not.toHaveBeenCalled();
  });

  it("lists owned tasks filtered by status with pagination", async () => {
    const tasks = [{ id: "task_1", title: "Ship" }];
    mocks.taskFindMany.mockResolvedValue(tasks);

    const res = await GET(
      new Request("http://localhost:3000/api/tasks?status=IN_PROGRESS&limit=20&offset=5")
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: tasks, meta: { limit: 20, offset: 5 } });
    expect(mocks.taskFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123", status: "IN_PROGRESS" },
      include: { project: true },
      orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
      take: 20,
      skip: 5
    });
  });

  it("ignores unknown status filters", async () => {
    await GET(new Request("http://localhost:3000/api/tasks?status=BLOCKED"));

    expect(mocks.taskFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user_123" } })
    );
  });
});

describe("API: POST /api/tasks", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postTask({ title: "Ship", projectId: "proj_1" }));

    expect(res.status).toBe(401);
    expect(mocks.taskCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid fields", async () => {
    const res = await POST(postTask({ title: "  ", projectId: "proj_1", priority: 6 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid task");
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 when the target project is not owned", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await POST(postTask({ title: "Ship", projectId: "proj_other" }));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_other", userId: "user_123" }
    });
    expect(mocks.taskCreate).not.toHaveBeenCalled();
  });

  it("creates a task with trimmed fields and priority", async () => {
    const task = { id: "task_1", title: "Ship", priority: 1 };
    mocks.taskCreate.mockResolvedValue(task);

    const res = await POST(
      postTask({
        title: "  Ship  ",
        description: "  Release the update  ",
        status: "IN_PROGRESS",
        priority: 1,
        projectId: "proj_1"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: task });
    expect(mocks.taskCreate).toHaveBeenCalledWith({
      data: {
        title: "Ship",
        description: "Release the update",
        status: "IN_PROGRESS",
        priority: 1,
        projectId: "proj_1",
        userId: "user_123"
      }
    });
  });

  it("stamps completedAt when a task is created as DONE", async () => {
    await POST(postTask({ title: "Already shipped", status: "DONE", projectId: "proj_1" }));

    expect(mocks.taskCreate).toHaveBeenCalledWith({
      data: {
        title: "Already shipped",
        status: "DONE",
        projectId: "proj_1",
        completedAt: expect.any(Date),
        userId: "user_123"
      }
    });
  });
});
