import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getEnv: vi.fn()
}));

vi.mock("@/lib/env", () => ({ getEnv: mocks.getEnv }));

import { register } from "./instrumentation";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("instrumentation register", () => {
  it("validates the environment for the Node.js server runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NEXT_PHASE", "");

    await register();

    expect(mocks.getEnv).toHaveBeenCalledTimes(1);
  });

  it("skips validation outside the Node.js runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("NEXT_PHASE", "");

    await register();

    expect(mocks.getEnv).not.toHaveBeenCalled();
  });

  it("skips validation during the production build phase", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");

    await register();

    expect(mocks.getEnv).not.toHaveBeenCalled();
  });

  it("logs the configuration problem and exits on invalid env", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NEXT_PHASE", "");
    mocks.getEnv.mockImplementationOnce(() => {
      throw new Error("Invalid environment configuration:\n- DATABASE_URL: Required");
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as unknown as typeof process.exit);

    await register();

    expect(consoleError).toHaveBeenCalledWith("Invalid environment configuration:\n- DATABASE_URL: Required");
    expect(exit).toHaveBeenCalledWith(1);
  });
});
