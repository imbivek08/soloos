import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  contentIdeaFindMany: vi.fn(),
  contentIdeaCreate: vi.fn(),
  workSessionFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    contentIdea: {
      findMany: mocks.contentIdeaFindMany,
      create: mocks.contentIdeaCreate
    },
    workSession: {
      findFirst: mocks.workSessionFindFirst
    }
  }
}));

import { GET, POST } from "./route";

function postContent(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/content", {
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
  mocks.contentIdeaFindMany.mockResolvedValue([]);
  mocks.contentIdeaCreate.mockResolvedValue({ id: "idea_1" });
  mocks.workSessionFindFirst.mockResolvedValue({ id: "ws_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/content", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/content"));

    expect(res.status).toBe(401);
    expect(mocks.contentIdeaFindMany).not.toHaveBeenCalled();
  });

  it("lists owned content ideas with linked session summaries and pagination", async () => {
    const items = [{ id: "idea_1", title: "Why I log build sessions" }];
    mocks.contentIdeaFindMany.mockResolvedValue(items);

    const res = await GET(new Request("http://localhost:3000/api/content?limit=25&offset=10"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: items, meta: { limit: 25, offset: 10 } });
    expect(mocks.contentIdeaFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123" },
      include: { workSession: { select: { id: true, summary: true } } },
      orderBy: { updatedAt: "desc" },
      take: 25,
      skip: 10
    });
  });
});

describe("API: POST /api/content", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postContent({ title: "An idea" }));

    expect(res.status).toBe(401);
    expect(mocks.contentIdeaCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid fields", async () => {
    for (const body of [
      { title: "  " },
      { title: "An idea", format: "PODCAST" },
      { title: "An idea", status: "PUBLISHING" },
      { title: "An idea", workSessionId: 123 }
    ]) {
      const res = await POST(postContent(body));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid content");
    }
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 when the linked work session is not owned", async () => {
    mocks.workSessionFindFirst.mockResolvedValue(null);

    const res = await POST(postContent({ title: "An idea", workSessionId: "ws_other" }));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Work session not found");
    expect(mocks.workSessionFindFirst).toHaveBeenCalledWith({
      where: { id: "ws_other", userId: "user_123" }
    });
    expect(mocks.contentIdeaCreate).not.toHaveBeenCalled();
  });

  it("creates a content idea linked to an owned work session", async () => {
    const idea = { id: "idea_1", title: "Why I log build sessions" };
    mocks.contentIdeaCreate.mockResolvedValue(idea);

    const res = await POST(
      postContent({
        title: "  Why I log build sessions  ",
        source: "  Session details  ",
        angle: "  Show the messy middle  ",
        format: "TEXT_POST",
        status: "DRAFT",
        draft: "Draft copy",
        platform: "  LinkedIn  ",
        workSessionId: "ws_1"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: idea });
    expect(mocks.workSessionFindFirst).toHaveBeenCalledWith({
      where: { id: "ws_1", userId: "user_123" }
    });
    expect(mocks.contentIdeaCreate).toHaveBeenCalledWith({
      data: {
        title: "Why I log build sessions",
        source: "Session details",
        angle: "Show the messy middle",
        format: "TEXT_POST",
        status: "DRAFT",
        draft: "Draft copy",
        platform: "LinkedIn",
        workSessionId: "ws_1",
        userId: "user_123"
      }
    });
  });

  it("creates an unlinked content idea without a session lookup", async () => {
    const res = await POST(postContent({ title: "Founder lessons" }));

    expect(res.status).toBe(201);
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
    expect(mocks.contentIdeaCreate).toHaveBeenCalledWith({
      data: { title: "Founder lessons", userId: "user_123" }
    });
  });

  it("stamps publishedAt and stores a valid publishedUrl when created as PUBLISHED", async () => {
    await POST(
      postContent({
        title: "Shipped",
        status: "PUBLISHED",
        publishedUrl: "https://example.com/posts/shipped"
      })
    );

    expect(mocks.contentIdeaCreate).toHaveBeenCalledWith({
      data: {
        title: "Shipped",
        status: "PUBLISHED",
        publishedUrl: "https://example.com/posts/shipped",
        publishedAt: expect.any(Date),
        userId: "user_123"
      }
    });
  });

  it("rejects a malformed publishedUrl", async () => {
    const res = await POST(postContent({ title: "Shipped", publishedUrl: "not a url" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid content");
    expect(mocks.contentIdeaCreate).not.toHaveBeenCalled();
  });

  it("rejects non-http publishedUrl schemes", async () => {
    const res = await POST(postContent({ title: "Shipped", publishedUrl: "javascript:alert(1)" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid content");
    expect(mocks.contentIdeaCreate).not.toHaveBeenCalled();
  });
});
