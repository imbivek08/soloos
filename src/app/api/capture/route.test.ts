import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  contentIdeaCreate: vi.fn(),
  taskCreate: vi.fn(),
  workSessionCreate: vi.fn(),
  projectFindFirst: vi.fn(),
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    contentIdea: { create: mocks.contentIdeaCreate },
    task: { create: mocks.taskCreate },
    workSession: { create: mocks.workSessionCreate },
    project: { findFirst: mocks.projectFindFirst },
  },
}));

import { POST } from "./route";

function postCapture(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.contentIdeaCreate.mockResolvedValue({ id: "idea_1" });
  mocks.taskCreate.mockResolvedValue({ id: "task_1" });
  mocks.workSessionCreate.mockResolvedValue({ id: "ws_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

describe("API: POST /api/capture - auth and validation", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postCapture({ text: "Test", kind: "WORK_NOTE" }));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
    expect(mocks.workSessionCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for empty text", async () => {
    const res = await POST(postCapture({ text: "", kind: "INVALID" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });

  it("returns 400 for an unknown kind", async () => {
    const res = await POST(postCapture({ text: "test", kind: "UNKNOWN" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });

  it("returns 400 for whitespace-only text", async () => {
    const res = await POST(postCapture({ text: "  ", kind: "WORK_NOTE" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });
});

describe("API: POST /api/capture - success paths", () => {
  it("creates a content idea successfully", async () => {
    const res = await POST(postCapture({ text: "Test content idea", kind: "CONTENT_IDEA" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "idea_1", type: "content" });
    expect(mocks.contentIdeaCreate).toHaveBeenCalledWith({
      data: {
        title: "Test content idea",
        source: "Test content idea",
        format: "SHORT_VIDEO",
        status: "IDEA",
        userId: "user_123",
      },
    });
  });

  it("creates a task successfully when a project exists", async () => {
    const res = await POST(postCapture({ text: "A task", kind: "TASK" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "task_1", type: "task" });
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { userId: "user_123" },
      orderBy: { updatedAt: "desc" },
    });
    expect(mocks.taskCreate).toHaveBeenCalledWith({
      data: {
        title: "A task",
        description: "A task",
        projectId: "proj_1",
        userId: "user_123",
      },
    });
  });

  it("uses an explicitly chosen project for a task capture", async () => {
    mocks.projectFindFirst.mockResolvedValueOnce({ id: "proj_2", userId: "user_123" });

    const res = await POST(postCapture({ text: "A task", kind: "TASK", projectId: "proj_2" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "task_1", type: "task" });
    expect(mocks.projectFindFirst).toHaveBeenCalledTimes(1);
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_2", userId: "user_123" },
    });
    expect(mocks.taskCreate).toHaveBeenCalledWith({
      data: {
        title: "A task",
        description: "A task",
        projectId: "proj_2",
        userId: "user_123",
      },
    });
  });

  it("returns 404 when an optional projectId is not owned", async () => {
    mocks.projectFindFirst.mockResolvedValueOnce(null);

    const res = await POST(postCapture({ text: "A task", kind: "TASK", projectId: "proj_other" }));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.taskCreate).not.toHaveBeenCalled();
    expect(mocks.workSessionCreate).not.toHaveBeenCalled();
  });

  it("returns 409 for a task capture when no project exists", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await POST(postCapture({ text: "A task", kind: "TASK" }));
    const data = await res.json();

    expect(res.status).toBe(409);
    expect(data.error).toBe("Create a project before capturing a task");
    expect(mocks.taskCreate).not.toHaveBeenCalled();
  });

  it("creates a work session for WORK_NOTE", async () => {
    const res = await POST(postCapture({ text: "Work session summary", kind: "WORK_NOTE" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "ws_1", type: "work-session" });
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: {
        summary: "Work session summary",
        details: "Work session summary",
        learnings: undefined,
        category: "BUILD",
        userId: "user_123",
      },
    });
  });

  it("creates a work session with learnings for LEARNING", async () => {
    const res = await POST(postCapture({ text: "Learned about hooks", kind: "LEARNING" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "ws_1", type: "work-session" });
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: {
        summary: "Learned about hooks",
        details: undefined,
        learnings: "Learned about hooks",
        category: "LEARNING",
        userId: "user_123",
      },
    });
  });

  it("attaches a work note to a chosen project after validating ownership", async () => {
    mocks.projectFindFirst.mockResolvedValueOnce({ id: "proj_2", userId: "user_123" });

    const res = await POST(postCapture({ text: "Work note with context", kind: "WORK_NOTE", projectId: "proj_2" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "ws_1", type: "work-session" });
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_2", userId: "user_123" },
    });
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: {
        summary: "Work note with context",
        details: "Work note with context",
        learnings: undefined,
        category: "BUILD",
        projectId: "proj_2",
        userId: "user_123",
      },
    });
  });

  it("attaches a learning to a chosen project after validating ownership", async () => {
    mocks.projectFindFirst.mockResolvedValueOnce({ id: "proj_2", userId: "user_123" });

    const res = await POST(postCapture({ text: "Learned something", kind: "LEARNING", projectId: "proj_2" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "ws_1", type: "work-session" });
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: {
        summary: "Learned something",
        details: undefined,
        learnings: "Learned something",
        category: "LEARNING",
        projectId: "proj_2",
        userId: "user_123",
      },
    });
  });

  it("returns 500 when persistence fails", async () => {
    mocks.contentIdeaCreate.mockRejectedValue(new Error("database unavailable"));

    const res = await POST(postCapture({ text: "Test content idea", kind: "CONTENT_IDEA" }));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Unable to save capture");
  });
});
