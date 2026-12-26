import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  learningItemFindMany: vi.fn(),
  learningItemCreate: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    learningItem: {
      findMany: mocks.learningItemFindMany,
      create: mocks.learningItemCreate
    }
  }
}));

import { GET, POST } from "./route";

function postLearning(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/learning", {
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
  mocks.learningItemFindMany.mockResolvedValue([]);
  mocks.learningItemCreate.mockResolvedValue({ id: "learn_1" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/learning", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/learning"));

    expect(res.status).toBe(401);
    expect(mocks.learningItemFindMany).not.toHaveBeenCalled();
  });

  it("lists owned learning items ordered by status and recency with pagination", async () => {
    const items = [{ id: "learn_1", title: "Prisma nested writes" }];
    mocks.learningItemFindMany.mockResolvedValue(items);

    const res = await GET(new Request("http://localhost:3000/api/learning?limit=15&offset=5"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: items, meta: { limit: 15, offset: 5 } });
    expect(mocks.learningItemFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123" },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      take: 15,
      skip: 5
    });
  });

  it("returns 500 when listing fails", async () => {
    mocks.learningItemFindMany.mockRejectedValue(new Error("database unavailable"));

    const res = await GET(new Request("http://localhost:3000/api/learning"));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});

describe("API: POST /api/learning", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postLearning({ title: "Prisma nested writes" }));

    expect(res.status).toBe(401);
    expect(mocks.learningItemCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid fields and non-http resource URLs", async () => {
    for (const body of [
      { title: "   " },
      { title: "  Topic  ", status: "STUDYING" },
      { title: "Topic", resourceUrl: "not a url" },
      { title: "Topic", resourceUrl: "ftp://example.com/resource" },
      { title: "Topic", nextAction: "x".repeat(501) }
    ]) {
      const res = await POST(postLearning(body));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid learning item");
    }
    expect(mocks.learningItemCreate).not.toHaveBeenCalled();
  });

  it("creates a minimal learning item without a completion timestamp", async () => {
    const item = { id: "learn_1", title: "Prisma nested writes" };
    mocks.learningItemCreate.mockResolvedValue(item);

    const res = await POST(postLearning({ title: "  Prisma nested writes  " }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: item });
    expect(mocks.learningItemCreate).toHaveBeenCalledWith({
      data: { title: "Prisma nested writes", userId: "user_123" }
    });
  });

  it("creates a learning item with resource, next action, notes, and status", async () => {
    await POST(
      postLearning({
        title: "  Postgres index basics  ",
        notes: "  Check query plans  ",
        resourceUrl: "https://www.postgresql.org/docs/current/indexes.html",
        nextAction: "  Run EXPLAIN on plan queries  ",
        status: "PRACTICING"
      })
    );

    expect(mocks.learningItemCreate).toHaveBeenCalledWith({
      data: {
        title: "Postgres index basics",
        notes: "Check query plans",
        resourceUrl: "https://www.postgresql.org/docs/current/indexes.html",
        nextAction: "Run EXPLAIN on plan queries",
        status: "PRACTICING",
        userId: "user_123"
      }
    });
  });

  it("stamps completedAt when creating a COMPLETED learning item", async () => {
    await POST(postLearning({ title: "React composition", status: "COMPLETED" }));

    expect(mocks.learningItemCreate).toHaveBeenCalledWith({
      data: {
        title: "React composition",
        status: "COMPLETED",
        completedAt: expect.any(Date),
        userId: "user_123"
      }
    });
  });

  it("returns 500 when creation fails", async () => {
    mocks.learningItemCreate.mockRejectedValue(new Error("write failed"));

    const res = await POST(postLearning({ title: "Prisma nested writes" }));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});
