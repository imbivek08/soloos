import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const GET = vi.fn();
  const POST = vi.fn();
  const calls: unknown[] = [];
  return {
    GET,
    POST,
    calls,
    toNextJsHandler: vi.fn((auth: unknown) => {
      calls.push(auth);
      return { GET, POST };
    })
  };
});

vi.mock("better-auth/next-js", () => ({ toNextJsHandler: mocks.toNextJsHandler }));
vi.mock("@/lib/auth", () => ({ auth: { __brand: "auth" } }));

import { GET, POST } from "./route";

describe("auth route handler", () => {
  it("mounts the Better Auth handlers for GET and POST", () => {
    expect(mocks.calls).toEqual([{ __brand: "auth" }]);
    expect(GET).toBe(mocks.GET);
    expect(POST).toBe(mocks.POST);
  });
});
