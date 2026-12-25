import { describe, expect, it } from "vitest";
import { envSchema, formatEnvIssues, getEnv, parseEnv } from "./env";

const validEnv = {
  DATABASE_URL: "postgresql://soloos:soloos@localhost:5432/soloos?schema=public",
  BETTER_AUTH_SECRET: "secret-value-that-is-at-least-32-chars",
  BETTER_AUTH_URL: "http://localhost:3000"
};

describe("env validation", () => {
  it("accepts a valid environment", () => {
    const parsed = parseEnv(validEnv);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toEqual(validEnv);
  });

  it("accepts postgres:// URLs", () => {
    const parsed = parseEnv({ ...validEnv, DATABASE_URL: "postgres://user:pass@localhost:5432/soloos" });
    expect(parsed.success).toBe(true);
  });

  it("trims string values", () => {
    const parsed = parseEnv({
      ...validEnv,
      DATABASE_URL: `  ${validEnv.DATABASE_URL}  `,
      BETTER_AUTH_URL: "  http://localhost:3000  "
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.DATABASE_URL).toBe(validEnv.DATABASE_URL);
      expect(parsed.data.BETTER_AUTH_URL).toBe("http://localhost:3000");
    }
  });

  it("rejects missing variables with clear messages", () => {
    const parsed = parseEnv({});
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const message = formatEnvIssues(parsed.error.issues);
      expect(message).toContain("- DATABASE_URL:");
      expect(message).toContain("- BETTER_AUTH_SECRET:");
      expect(message).toContain("- BETTER_AUTH_URL:");
    }
  });

  it("rejects non-PostgreSQL database URLs", () => {
    const parsed = parseEnv({ ...validEnv, DATABASE_URL: "mysql://localhost/soloos" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe("DATABASE_URL must be a PostgreSQL connection string");
    }
  });

  it("rejects a short auth secret and an invalid base URL", () => {
    const parsed = envSchema.safeParse({
      ...validEnv,
      BETTER_AUTH_SECRET: "too-short",
      BETTER_AUTH_URL: "not-a-url"
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = parsed.error.issues.map(issue => issue.path.join("."));
      expect(fields).toEqual(expect.arrayContaining(["BETTER_AUTH_SECRET", "BETTER_AUTH_URL"]));
    }
  });

  it("getEnv returns validated data", () => {
    expect(getEnv(validEnv)).toEqual(validEnv);
  });

  it("getEnv throws an aggregated configuration error", () => {
    expect(() => getEnv({})).toThrow(/Invalid environment configuration:/);
    expect(() => getEnv({ ...validEnv, BETTER_AUTH_SECRET: "short" })).toThrow(
      /BETTER_AUTH_SECRET: BETTER_AUTH_SECRET must be at least 32 characters/
    );
  });
});
