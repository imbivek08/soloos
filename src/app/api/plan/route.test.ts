import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  dailyPlanItemFindMany: vi.fn(),
  dailyPlanItemCreate: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    dailyPlanItem: {
      findMany: mocks.dailyPlanItemFindMany,
      create: mocks.dailyPlanItemCreate
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { GET, POST } from "./route";

function postPlanItem(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/plan", {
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
  mocks.dailyPlanItemFindMany.mockResolvedValue([]);
  mocks.dailyPlanItemCreate.mockResolvedValue({ id: "plan_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/plan", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/plan"));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
    expect(mocks.dailyPlanItemFindMany).not.toHaveBeenCalled();
  });

  it("rejects invalid date, before, status, and conflicting filters", async () => {
    for (const query of [
      "date=2026-02-31",
      "before=2026-13-01",
      "date=2026-12-26&before=2026-12-25",
      "status=DOING"
    ]) {
      const res = await GET(new Request(`http://localhost:3000/api/plan?${query}`));
      expect(res.status).toBe(400);
      expect(mocks.dailyPlanItemFindMany).not.toHaveBeenCalled();
    }
  });

  it("lists a day's plan items with linked project details and pagination", async () => {
    const items = [{ id: "plan_1", title: "Ship plan page", area: "PERSONAL" }];
    mocks.dailyPlanItemFindMany.mockResolvedValue(items);

    const res = await GET(
      new Request("http://localhost:3000/api/plan?date=2026-12-26&limit=10&offset=5")
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: items, meta: { limit: 10, offset: 5 } });
    expect(mocks.dailyPlanItemFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123", date: "2026-12-26" },
      include: { project: { select: { id: true, name: true, kind: true } } },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      take: 10,
      skip: 5
    });
  });

  it("supports before and status filters together", async () => {
    await GET(new Request("http://localhost:3000/api/plan?before=2026-12-26&status=TODO"));

    expect(mocks.dailyPlanItemFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_123", date: { lt: "2026-12-26" }, status: "TODO" }
      })
    );
  });

  it("returns 500 when listing fails", async () => {
    mocks.dailyPlanItemFindMany.mockRejectedValue(new Error("database unavailable"));

    const res = await GET(new Request("http://localhost:3000/api/plan"));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});

describe("API: POST /api/plan", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postPlanItem({ title: "Ship it", area: "PERSONAL", date: "2026-12-26" }));

    expect(res.status).toBe(401);
    expect(mocks.dailyPlanItemCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid fields and impossible dates", async () => {
    for (const body of [
      { title: "   ", area: "PERSONAL", date: "2026-12-26" },
      { title: "Ship it", area: "BUSY", date: "2026-12-26" },
      { title: "Ship it", area: "PERSONAL", date: "2026-02-31" },
      { title: "Ship it", area: "PERSONAL", date: "2026-2-5" },
      { title: "Read it", area: "READING", date: "2026-12-26", resourceUrl: "javascript:alert(1)" },
      { title: "Read it", area: "READING", date: "2026-12-26", resourceUrl: "ftp://example.com/file" },
      { title: "Read it", area: "READING", date: "2026-12-26", resourceUrl: "not a url" }
    ]) {
      const res = await POST(postPlanItem(body));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid plan item");
    }
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.dailyPlanItemCreate).not.toHaveBeenCalled();
  });

  it("returns 404 when the linked project is not owned", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await POST(
      postPlanItem({
        title: "Ship it",
        area: "PERSONAL",
        date: "2026-12-26",
        projectId: "proj_other"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_other", userId: "user_123" }
    });
    expect(mocks.dailyPlanItemCreate).not.toHaveBeenCalled();
  });

  it("creates an unlinked plan block with trimmed fields", async () => {
    const item = { id: "plan_1", title: "Outline milestone", area: "WRITING" };
    mocks.dailyPlanItemCreate.mockResolvedValue(item);

    const res = await POST(
      postPlanItem({ title: "  Outline milestone  ", area: "WRITING", date: "2026-12-26" })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: item });
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.dailyPlanItemCreate).toHaveBeenCalledWith({
      data: {
        title: "Outline milestone",
        area: "WRITING",
        date: "2026-12-26",
        projectId: null,
        userId: "user_123"
      }
    });
  });

  it("creates a plan block linked to an owned project", async () => {
    await POST(
      postPlanItem({
        title: "Build the plan page",
        area: "PERSONAL",
        date: "2026-12-26",
        projectId: "proj_1"
      })
    );

    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_1", userId: "user_123" }
    });
    expect(mocks.dailyPlanItemCreate).toHaveBeenCalledWith({
      data: {
        title: "Build the plan page",
        area: "PERSONAL",
        date: "2026-12-26",
        projectId: "proj_1",
        userId: "user_123"
      }
    });
  });

  it("creates a reading block with a resource link", async () => {
    const item = {
      id: "plan_2",
      title: "Read an article",
      area: "READING",
      resourceUrl: "https://example.com/article"
    };
    mocks.dailyPlanItemCreate.mockResolvedValue(item);

    const res = await POST(
      postPlanItem({
        title: "Read an article",
        area: "READING",
        date: "2026-12-26",
        resourceUrl: "https://example.com/article"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: item });
    expect(mocks.dailyPlanItemCreate).toHaveBeenCalledWith({
      data: {
        title: "Read an article",
        area: "READING",
        date: "2026-12-26",
        resourceUrl: "https://example.com/article",
        projectId: null,
        userId: "user_123"
      }
    });
  });

  it("returns 500 when creation fails", async () => {
    mocks.dailyPlanItemCreate.mockRejectedValue(new Error("write failed"));

    const res = await POST(
      postPlanItem({ title: "Ship it", area: "CONTENT", date: "2026-12-26" })
    );
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});
