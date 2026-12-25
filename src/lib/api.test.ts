import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonError, parsePagination, withRouteErrorHandling } from "./api";

describe("jsonError", () => {
  it("creates an error response without details", async () => {
    const response = jsonError("Not found", 404);
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Not found" });
  });

  it("includes validation details when provided", async () => {
    const details = { formErrors: [], fieldErrors: { name: ["Required"] } };
    const response = jsonError("Invalid project", 400, details);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid project", details });
  });
});

describe("withRouteErrorHandling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the handler response and forwards arguments", async () => {
    const handler = vi.fn(async (id: string) => {
      return new Response(JSON.stringify({ id }), { status: 201 });
    });
    const wrapped = withRouteErrorHandling(handler);

    const response = await wrapped("abc");

    expect(handler).toHaveBeenCalledWith("abc");
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ id: "abc" });
  });

  it("logs unexpected errors and returns a 500 response", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapped = withRouteErrorHandling(async () => {
      throw new Error("database unavailable");
    });

    const response = await wrapped();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Internal server error" });
    expect(consoleError).toHaveBeenCalledWith("API route error:", expect.any(Error));
  });
});

describe("parsePagination", () => {
  it("defaults to limit 100 and offset 0", () => {
    expect(parsePagination(new URLSearchParams())).toEqual({ limit: 100, offset: 0 });
  });

  it("parses valid limit and offset values", () => {
    expect(parsePagination(new URLSearchParams("limit=25&offset=50"))).toEqual({ limit: 25, offset: 50 });
  });

  it("caps limit and floors decimal values", () => {
    expect(parsePagination(new URLSearchParams("limit=500&offset=2.9"))).toEqual({ limit: 200, offset: 2 });
    expect(parsePagination(new URLSearchParams("limit=12.8"))).toEqual({ limit: 12, offset: 0 });
  });

  it("ignores invalid values", () => {
    expect(parsePagination(new URLSearchParams("limit=0&offset=-5"))).toEqual({ limit: 100, offset: 0 });
    expect(parsePagination(new URLSearchParams("limit=abc&offset=xyz"))).toEqual({ limit: 100, offset: 0 });
    expect(parsePagination(new URLSearchParams("limit=Infinity&offset=Infinity"))).toEqual({ limit: 100, offset: 0 });
  });

  it("supports custom defaults and maximums", () => {
    expect(parsePagination(new URLSearchParams(), { defaultLimit: 20, maxLimit: 50 })).toEqual({
      limit: 20,
      offset: 0
    });
    expect(parsePagination(new URLSearchParams("limit=100"), { defaultLimit: 20, maxLimit: 50 })).toEqual({
      limit: 50,
      offset: 0
    });
  });
});
