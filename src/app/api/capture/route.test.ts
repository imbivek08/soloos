import { describe, expect, it, beforeEach, vi } from "vitest";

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

vi.mock("@/lib/capture", () => ({
  captureSchema: {
    safeParse: async (data: any) => {
      // Always succeed for any data with text property
      return { success: true, data };
    },
  },
}));

// Now import the route handler - it will use the mocked modules
import { POST } from "./route";
import { NextResponse } from "next/server";

describe("API: POST /api/capture", () => {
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

  it("creates content idea successfully", async () => {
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