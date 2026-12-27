import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  workSessionFindFirst: vi.fn(),
  workSessionUpdate: vi.fn(),
  workSessionDelete: vi.fn(),
  projectFindFirst: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    workSession: {
      findFirst: mocks.workSessionFindFirst,
      update: mocks.workSessionUpdate,
      delete: mocks.workSessionDelete
    },
    project: {
      findFirst: mocks.projectFindFirst
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(sessionId = "ws_1") {
  return { params: Promise.resolve({ sessionId }) };
}

function patchSession(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/sessions/ws_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deleteSession() {
  return new Request("http://localhost:3000/api/sessions/ws_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.workSessionFindFirst.mockResolvedValue({ id: "ws_1", userId: "user_123" });
  mocks.workSessionUpdate.mockResolvedValue({ id: "ws_1", summary: "Updated" });
  mocks.workSessionDelete.mockResolvedValue({ id: "ws_1" });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/sessions/:sessionId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchSession({ summary: "Updated" }), context());

    expect(res.status).toBe(401);
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    const res = await PATCH(patchSession({ summary: "  ", durationMin: 2000 }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid work session");
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned session", async () => {
    mocks.workSessionFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchSession({ summary: "Updated" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Work session not found");
    expect(mocks.workSessionUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when linking an unowned project", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchSession({ projectId: "proj_other" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.workSessionUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned session and verifies linked projects", async () => {
    const updated = { id: "ws_1", summary: "Updated" };
    mocks.workSessionUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchSession({
        summary: "  Updated  ",
        details: null,
        durationMin: 30,
        projectId: "proj_1"
      }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_1", userId: "user_123" }
    });
    expect(mocks.workSessionUpdate).toHaveBeenCalledWith({
      where: { id: "ws_1" },
      data: { summary: "Updated", details: null, durationMin: 30, projectId: "proj_1" }
    });
  });

  it("updates the journal category", async () => {
    mocks.workSessionUpdate.mockResolvedValue({ id: "ws_1", category: "READING" });

    const res = await PATCH(patchSession({ category: "READING" }), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "ws_1", category: "READING" } });
    expect(mocks.workSessionUpdate).toHaveBeenCalledWith({
      where: { id: "ws_1" },
      data: { category: "READING" }
    });
  });

  it("rejects an invalid journal category", async () => {
    const res = await PATCH(patchSession({ category: "STUDY" }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid work session");
    expect(mocks.workSessionFindFirst).not.toHaveBeenCalled();
  });

  it("clears the project link without an ownership lookup", async () => {
    const res = await PATCH(patchSession({ projectId: null, durationMin: null }), context());

    expect(res.status).toBe(200);
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
    expect(mocks.workSessionUpdate).toHaveBeenCalledWith({
      where: { id: "ws_1" },
      data: { projectId: null, durationMin: null }
    });
  });
});

describe("API: DELETE /api/sessions/:sessionId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deleteSession(), context());

    expect(res.status).toBe(401);
    expect(mocks.workSessionDelete).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned session", async () => {
    mocks.workSessionFindFirst.mockResolvedValue(null);

    const res = await DELETE(deleteSession(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Work session not found");
    expect(mocks.workSessionDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned session", async () => {
    const res = await DELETE(deleteSession(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "ws_1" } });
    expect(mocks.workSessionDelete).toHaveBeenCalledWith({ where: { id: "ws_1" } });
  });
});
