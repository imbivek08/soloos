import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  projectFindMany: vi.fn(),
  projectCreate: vi.fn()
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: mocks.requireSession
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    project: {
      findMany: mocks.projectFindMany,
      create: mocks.projectCreate
    }
  }
}));

import { GET, POST } from "./route";

function postProject(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/projects", {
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
  mocks.projectFindMany.mockResolvedValue([]);
  mocks.projectCreate.mockResolvedValue({ id: "proj_1" });
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("API: GET /api/projects", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost:3000/api/projects"));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
    expect(mocks.projectFindMany).not.toHaveBeenCalled();
  });

  it("lists owned projects with counts and pagination", async () => {
    const projects = [{ id: "proj_1", name: "SoloOS" }];
    mocks.projectFindMany.mockResolvedValue(projects);

    const res = await GET(new Request("http://localhost:3000/api/projects?limit=10&offset=5"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ data: projects, meta: { limit: 10, offset: 5 } });
    expect(mocks.projectFindMany).toHaveBeenCalledWith({
      where: { userId: "user_123" },
      include: { _count: { select: { tasks: true, sessions: true } } },
      orderBy: { updatedAt: "desc" },
      take: 10,
      skip: 5
    });
  });

  it("returns 500 when listing fails", async () => {
    mocks.projectFindMany.mockRejectedValue(new Error("database unavailable"));

    const res = await GET(new Request("http://localhost:3000/api/projects"));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Internal server error");
  });
});

describe("API: POST /api/projects", () => {
  it("returns 401 when there is no session", async () => {
    mocks.requireSession.mockResolvedValue(null);

    const res = await POST(postProject({ name: "SoloOS" }));

    expect(res.status).toBe(401);
    expect(mocks.projectCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for validation failures", async () => {
    const res = await POST(postProject({ name: "   ", repoUrl: "not-a-url" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid project");
    expect(data.details).toBeDefined();
    expect(mocks.projectCreate).not.toHaveBeenCalled();
  });

  it("creates a project with trimmed fields", async () => {
    const project = { id: "proj_1", name: "SoloOS" };
    mocks.projectCreate.mockResolvedValue(project);

    const res = await POST(
      postProject({
        name: "  SoloOS  ",
        description: "  Build log  ",
        repoUrl: "https://github.com/example/soloos"
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: project });
    expect(mocks.projectCreate).toHaveBeenCalledWith({
      data: {
        name: "SoloOS",
        description: "Build log",
        repoUrl: "https://github.com/example/soloos",
        userId: "user_123"
      }
    });
  });

  it("normalizes an empty repository URL to null", async () => {
    const res = await POST(postProject({ name: "SoloOS", repoUrl: "" }));

    expect(res.status).toBe(201);
    expect(mocks.projectCreate).toHaveBeenCalledWith({
      data: { name: "SoloOS", repoUrl: null, userId: "user_123" }
    });
  });

  it("creates a freelance project with kind and client name", async () => {
    const project = {
      id: "proj_2",
      name: "Portfolio refresh",
      kind: "FREELANCE",
      clientName: "Northwind Studio"
    };
    mocks.projectCreate.mockResolvedValue(project);

    const res = await POST(
      postProject({
        name: "  Portfolio refresh  ",
        kind: "FREELANCE",
        clientName: "  Northwind Studio  "
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ data: project });
    expect(mocks.projectCreate).toHaveBeenCalledWith({
      data: {
        name: "Portfolio refresh",
        kind: "FREELANCE",
        clientName: "Northwind Studio",
        repoUrl: null,
        userId: "user_123"
      }
    });
  });

  it("rejects an invalid project kind or blank client name", async () => {
    for (const body of [
      { name: "SoloOS", kind: "CLIENT" },
      { name: "SoloOS", kind: "FREELANCE", clientName: "   " }
    ]) {
      const res = await POST(postProject(body));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toBe("Invalid project");
    }
    expect(mocks.projectCreate).not.toHaveBeenCalled();
  });
});
