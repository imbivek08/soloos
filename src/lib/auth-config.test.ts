import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  betterAuth: vi.fn((config: unknown) => ({ options: config })),
  prismaAdapter: vi.fn((prisma: unknown, options: unknown) => ({ prisma, options }))
}));

vi.mock("better-auth", () => ({ betterAuth: mocks.betterAuth }));
vi.mock("better-auth/adapters/prisma", () => ({ prismaAdapter: mocks.prismaAdapter }));
vi.mock("@/lib/prisma", () => ({ prisma: { __brand: "prisma" } }));

describe("auth configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("configures email/password auth with the Prisma adapter and env values", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "secret-value-that-is-at-least-32-chars");
    vi.stubEnv("BETTER_AUTH_URL", "https://soloos.example.com");

    await import("./auth");

    expect(mocks.prismaAdapter).toHaveBeenCalledWith({ __brand: "prisma" }, { provider: "postgresql" });
    expect(mocks.betterAuth).toHaveBeenCalledWith({
      database: { prisma: { __brand: "prisma" }, options: { provider: "postgresql" } },
      emailAndPassword: { enabled: true },
      secret: "secret-value-that-is-at-least-32-chars",
      baseURL: "https://soloos.example.com"
    });
  });
});
