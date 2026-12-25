import { describe, expect, it, beforeEach, vi } from "vitest";
import { POST } from "./route";
import { NextResponse } from "next/server";

// Mock modules using vi.mock WITH synchronous factory functions
// (vitest requires synchronous mock factories for certain import patterns)

vi.mock("@/lib/prisma", async () => ({
  prisma: {
    contentIdea: {
      create: async (data: any) => ({ id: `idea_${Math.random().toString(36).slice(2, 8)}`, ...data }),
    },
    task: {
      create: async (data: any) => ({ id: `task_${Math.random().toString(36).slice(2, 8)}`, ...data }),
    },
    workSession: {
      create: async (data: any) => ({ id: `ws_${Math.random().toString(36).slice(2, 8)}`, ...data }),
    },
    project: {
      findFirst: async () => ({ id: "proj_1", userId: "user_123" }),
    },
  },
}));

vi.mock("@/lib/auth-server", async () => ({
  requireSession: async () => ({ user: { id: "user_123" } }),
}));

// Manual mock setup - override after vitest module resolution
let captureModule: any;

beforeEach(async () => {
  vi.clearAllMocks();
  captureModule = await import("@/lib/capture");
  // Override safeParse to always succeed for valid data
  captureModule.captureSchema.safeParse = async (data: any) => {
    if (!data?.text?.trim()?.length) return { success: false };
    if (data?.kind === "UNKNOWN") return { success: false };
    return { success: true, data };
  };
});

afterEach(() => {
  // Restore - can't truly restore but clear state
});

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