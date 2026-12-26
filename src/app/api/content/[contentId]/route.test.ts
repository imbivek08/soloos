import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  contentIdeaFindFirst: vi.fn(),
  contentIdeaUpdate: vi.fn(),
  contentIdeaDelete: vi.fn(),
  workSessionFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    contentIdea: {
      findFirst: mocks.contentIdeaFindFirst,
      update: mocks.contentIdeaUpdate,
      delete: mocks.contentIdeaDelete
    },
    workSession: {
      findFirst: mocks.workSessionFindFirst
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(contentId = "idea_1") {
  return { params: Promise.resolve({ contentId }) };
}

function patchContent(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/content/idea_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deleteContent() {
  return new Request("http://localhost:3000/api/content/idea_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.contentIdeaFindFirst.mockResolvedValue({
    id: "idea_1",
    userId: "user_123",
    status: "DRAFT",
    publishedAt: null
  });
  mocks.contentIdeaUpdate.mockResolvedValue({ id: "idea_1", status: "DRAFT" });
  mocks.contentIdeaDelete.mockResolvedValue({ id: "idea_1" });
  mocks.workSessionFindFirst.mockResolvedValue({ id: "ws_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/content/:contentId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchContent({ status: "DRAFT" }), context());

    expect(res.status).toBe(401);
    expect(mocks.contentIdeaFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    const res = await PATCH(patchContent({ format: "PODCAST", status: "SHIPPED" }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid content");
    expect(mocks.contentIdeaFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned content idea", async () => {
    mocks.contentIdeaFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchContent({ status: "DRAFT" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Content not found");
    expect(mocks.contentIdeaUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when linking an unowned work session", async () => {
    mocks.workSessionFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchContent({ workSessionId: "ws_other" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Work session not found");
    expect(mocks.workSessionFindFirst).toHaveBeenCalledWith({
      where: { id: "ws_other", userId: "user_123" }
    });
    expect(mocks.contentIdeaUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned content idea with all editable fields", async () => {
    const updated = { id: "idea_1", title: "Updated idea" };
    mocks.contentIdeaUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchContent({
        title: "  Updated idea  ",
        source: null,
        angle: "  New angle  ",
        format: "NEWSLETTER",
        status: "READY_TO_PUBLISH",
        draft: "Final draft",
        platform: null,
        workSessionId: "ws_1"
      }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.workSessionFindFirst).toHaveBeenCalledWith({
      where: { id: "ws_1", userId: "user_123" }
    });
    expect(mocks.contentIdeaUpdate).toHaveBeenCalledWith({
      where: { id: "idea_1" },
      data: {
        title: "Updated idea",
        source: null,
        angle: "New angle",
        format: "NEWSLETTER",
        status: "READY_TO_PUBLISH",
        draft: "Final draft",
        platform: null,
        workSessionId: "ws_1"
      }
    });
  });

  it("clears the linked work session without an ownership lookup", async () => {
    const res = await PATCH(patchContent({ workSessionId: null, status: "DRAFT" }), context());

    expect(res.status).toBe(200);
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
    expect(mocks.contentIdeaUpdate).toHaveBeenCalledWith({
      where: { id: "idea_1" },
      data: { workSessionId: null, status: "DRAFT" }
    });
  });

  it("stamps publishedAt and stores publishedUrl when publishing", async () => {
    const res = await PATCH(
      patchContent({
        status: "PUBLISHED",
        publishedUrl: "https://example.com/published-piece"
      }),
      context()
    );

    expect(res.status).toBe(200);
    expect(mocks.contentIdeaUpdate).toHaveBeenCalledWith({
      where: { id: "idea_1" },
      data: {
        status: "PUBLISHED",
        publishedUrl: "https://example.com/published-piece",
        publishedAt: expect.any(Date)
      }
    });
  });

  it("preserves publishedAt on repeated PUBLISHED edits", async () => {
    const publishedAt = new Date("2026-12-20T09:00:00.000Z");
    mocks.contentIdeaFindFirst.mockResolvedValue({
      id: "idea_1",
      userId: "user_123",
      status: "PUBLISHED",
      publishedAt
    });

    await PATCH(patchContent({ status: "PUBLISHED", title: "  Tweaked  " }), context());

    expect(mocks.contentIdeaUpdate).toHaveBeenCalledWith({
      where: { id: "idea_1" },
      data: { status: "PUBLISHED", title: "Tweaked" }
    });
  });

  it("clears publishedAt when unpublishing and allows clearing publishedUrl", async () => {
    const publishedAt = new Date("2026-12-20T09:00:00.000Z");
    mocks.contentIdeaFindFirst.mockResolvedValue({
      id: "idea_1",
      userId: "user_123",
      status: "PUBLISHED",
      publishedAt
    });

    await PATCH(patchContent({ status: "EDITING", publishedUrl: null }), context());

    expect(mocks.contentIdeaUpdate).toHaveBeenCalledWith({
      where: { id: "idea_1" },
      data: { status: "EDITING", publishedUrl: null, publishedAt: null }
    });
  });

  it("rejects a malformed publishedUrl", async () => {
    const res = await PATCH(patchContent({ publishedUrl: "not a url" }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid content");
    expect(mocks.contentIdeaUpdate).not.toHaveBeenCalled();
  });
});

describe("API: DELETE /api/content/:contentId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deleteContent(), context());

    expect(res.status).toBe(401);
    expect(mocks.contentIdeaDelete).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned content idea", async () => {
    mocks.contentIdeaFindFirst.mockResolvedValue(null);

    const res = await DELETE(deleteContent(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Content not found");
    expect(mocks.contentIdeaDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned content idea", async () => {
    const res = await DELETE(deleteContent(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "idea_1" } });
    expect(mocks.contentIdeaDelete).toHaveBeenCalledWith({ where: { id: "idea_1" } });
  });
});
