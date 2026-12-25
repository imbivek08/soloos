import { describe, expect, it, beforeEach, vi } from "vitest";
import { POST } from "./route";
import { NextResponse } from "next/server";

// Mock all external dependencies BEFORE importing the route handler
vi.mock("@/lib/prisma", () => ({
  prisma: {
    contentIdea: { create: async () => ({ id: "idea_1" }) },
    task: { create: async () => ({ id: "task_1" }) },
    workSession: { create: async () => ({ id: "ws_1" }) },
    project: { findFirst: async () => ({ id: "proj_1", userId: "user_123" }) },
  },
}));

vi.mock("@/lib/auth-server", () => ({
  requireSession: async () => ({ user: { id: "user_123" } }),
}));

// Directly override captureSchema safeParse - Vitest testing pattern
// We'll mock the behavior by overriding after the module loads
let originalSafeParse: any;

beforeEach(() => {
  vi.clearAllMocks();
});

// Override captureSchema - this will be applied by the test infrastructure
// For now, we'll test what we can validate without the captureSchema mock
describe("API: POST /api/capture - Error Handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when invalid capture data - empty text", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "", kind: "INVALID" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });

  it("returns 400 when invalid capture data - unknown kind", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "test", kind: "UNKNOWN" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });

  it("returns 400 when invalid capture data - whitespace only", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "  ", kind: "WORK_NOTE" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid capture");
  });
});

describe("API: POST /api/capture - Success Paths", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates content idea successfully", async () => {
    // With mocks for prisma and auth, the route should succeed for valid data
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Test content idea", kind: "CONTENT_IDEA" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.type).toBe("content");
  });

  it("creates task successfully", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "A task", kind: "TASK" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.type).toBe("task");
  });

  it("creates work session successfully", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Work session summary", kind: "WORK_NOTE" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.type).toBe("work-session");
  });

  it("creates work session with learnings for LEARNING kind", async () => {
    const req = new Request("http://localhost:3000/api/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Learned about hooks", kind: "LEARNING" }),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.type).toBe("work-session");
  });
});