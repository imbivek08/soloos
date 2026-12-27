import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  projectFindFirst: vi.fn(),
  projectUpdate: vi.fn(),
  projectDelete: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    project: {
      findFirst: mocks.projectFindFirst,
      update: mocks.projectUpdate,
      delete: mocks.projectDelete
    }
  }
}));

import { DELETE, PATCH } from "./route";

function context(projectId = "proj_1") {
  return { params: Promise.resolve({ projectId }) };
}

function patchProject(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/projects/proj_1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function deleteProject() {
  return new Request("http://localhost:3000/api/projects/proj_1", { method: "DELETE" });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.requireSession.mockResolvedValue({ user: { id: "user_123" } });
  mocks.projectFindFirst.mockResolvedValue({ id: "proj_1", userId: "user_123" });
  mocks.projectUpdate.mockResolvedValue({ id: "proj_1", status: "ARCHIVED" });
  mocks.projectDelete.mockResolvedValue({ id: "proj_1" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: PATCH /api/projects/:projectId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await PATCH(patchProject({ name: "SoloOS" }), context());

    expect(res.status).toBe(401);
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid updates", async () => {
    const res = await PATCH(patchProject({ status: "DELETED", repoUrl: "not-a-url" }), context());
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid project");
    expect(mocks.projectFindFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned project", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await PATCH(patchProject({ name: "SoloOS" }), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectFindFirst).toHaveBeenCalledWith({
      where: { id: "proj_1", userId: "user_123" }
    });
    expect(mocks.projectUpdate).not.toHaveBeenCalled();
  });

  it("updates an owned project", async () => {
    const updated = { id: "proj_1", name: "SoloOS v2", status: "ARCHIVED" };
    mocks.projectUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchProject({ name: "  SoloOS v2  ", status: "ARCHIVED", description: null }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.projectUpdate).toHaveBeenCalledWith({
      where: { id: "proj_1" },
      data: { name: "SoloOS v2", status: "ARCHIVED", description: null }
    });
  });

  it("updates project kind and client name, including clearing the client", async () => {
    const updated = { id: "proj_1", kind: "FREELANCE", clientName: "Northwind Studio" };
    mocks.projectUpdate.mockResolvedValue(updated);

    const res = await PATCH(
      patchProject({ kind: "FREELANCE", clientName: "  Northwind Studio  " }),
      context()
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: updated });
    expect(mocks.projectUpdate).toHaveBeenCalledWith({
      where: { id: "proj_1" },
      data: { kind: "FREELANCE", clientName: "Northwind Studio" }
    });

    await PATCH(patchProject({ kind: "PERSONAL", clientName: null }), context());
    expect(mocks.projectUpdate).toHaveBeenLastCalledWith({
      where: { id: "proj_1" },
      data: { kind: "PERSONAL", clientName: null }
    });
  });
});

describe("API: DELETE /api/projects/:projectId", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await DELETE(deleteProject(), context());

    expect(res.status).toBe(401);
    expect(mocks.projectDelete).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or unowned project", async () => {
    mocks.projectFindFirst.mockResolvedValue(null);

    const res = await DELETE(deleteProject(), context());
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(mocks.projectDelete).not.toHaveBeenCalled();
  });

  it("deletes an owned project", async () => {
    const res = await DELETE(deleteProject(), context());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: { id: "proj_1" } });
    expect(mocks.projectDelete).toHaveBeenCalledWith({ where: { id: "proj_1" } });
  });
});
