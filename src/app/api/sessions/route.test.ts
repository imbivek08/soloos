import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  workSessionFindMany: vi.fn(),
  workSessionCreate: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    workSession: {
      findMany: mocks.workSessionFindMany,
      create: mocks.workSessionCreate
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { GET, POST } from "./route";

function postSession(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/sessions", {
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
  mocks.workSessionFindMany.mockResolvedValue([]);
  mocks.workSessionCreate.mockResolvedValue({ id: "ws_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/sessions", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/sessions"));

    expect(res.status).toBe(401);
    expect(mocks.workSessionFindMany).not.toHaveBeenCalled();
  });

  it("lists owned work sessions ordered by start time with pagination", async () => {
    const sessions = [{ id: "ws_1", summary: "Shipped edit flows" }];
    mocks.workSessionFindMany.mockResolvedValue(sessions);

    const res = await GET(new Request("http://localhost:3000/api/sessions?limit=15&offset=5"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: sessions, meta: { limit: 15, offset: 5 } });
    expect(mocks.workSessionFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123" },
      include: { project: true },
      orderBy: { startedAt: "desc" },
      take: 15,
      skip: 5
    });
  });
});

describe("API: POST /api/sessions", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postSession({ summary: "Shipped edits" }));

    expect(res.status).toBe(401);
    expect(mocks.workSessionCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid fields", async () => {
    for (const body of [
      { summary: "  " },
      { summary: "Worked on it", durationMin: 0 },
      { summary: "Worked on it", durationMin: 1441 },
      { summary: "Worked on it", durationMin: 1.5 },
      { summary: "Worked on it", category: "STUDY" }
    ]) {
      const res = await POST(postSession(body));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid work session");
    }
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 when the linked project is not owned", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await POST(postSession({ summary: "Worked on it", projectId: "proj_other" }));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_other", userId: "user_123" }
    });
    expect(mocks.workSessionCreate).not.toHaveBeenCalled();
  });

  it("creates a work session with all fields and an owned project", async () => {
    const workSession = { id: "ws_1", summary: "Shipped edits" };
    mocks.workSessionCreate.mockResolvedValue(workSession);

    const res = await POST(
      postSession({
        summary: "  Shipped edits  ",
        details: "  Wired editing flows  ",
        learnings: "  Reuse modals  ",
        blockers: "  Need hooks  ",
        durationMin: 45,
        projectId: "proj_1"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: workSession });
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_1", userId: "user_123" }
    });
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: {
        summary: "Shipped edits",
        details: "Wired editing flows",
        learnings: "Reuse modals",
        blockers: "Need hooks",
        durationMin: 45,
        projectId: "proj_1",
        userId: "user_123"
      }
    });
  });

  it("creates a personal work session without a project lookup", async () => {
    const res = await POST(postSession({ summary: "Quick fix" }));

    expect(res.status).toBe(201);
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: { summary: "Quick fix", userId: "user_123" }
    });
  });

  it("creates a learning-category session", async () => {
    const res = await POST(
      postSession({ summary: "  Studied Prisma writes  ", category: "LEARNING" })
    );

    expect(res.status).toBe(201);
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.workSessionCreate).toHaveBeenCalledWith({
      data: { summary: "Studied Prisma writes", category: "LEARNING", userId: "user_123" }
    });
  });
});
