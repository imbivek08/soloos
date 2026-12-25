import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

import { requireSession } from "./auth-server";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
});

describe("auth: requireSession", () => {
  it("returns the current session from the auth provider", async () => {
    const session = { user: { id: "user_123", name: "Test User", email: "test@example.com" } };
    mocks.getSession.mockResolvedValue(session);

    await expect(requireSession()).resolves.toBe(session);
    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.getSession.mock.calls[0][0].headers).toBeInstanceOf(Headers);
  });

  it("returns null when no session exists", async () => {
    mocks.getSession.mockResolvedValue(null);

    await expect(requireSession()).resolves.toBeNull();
  });
});
