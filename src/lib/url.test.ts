import { describe, expect, it } from "vitest";
import { isHttpUrl, safeHttpUrl } from "./url";

describe("url helpers", () => {
  it("accepts http and https URLs", () => {
    expect(isHttpUrl("https://example.com/post")).toBe(true);
    expect(isHttpUrl("http://localhost:3000/post")).toBe(true);
    expect(safeHttpUrl("https://example.com/post")).toBe("https://example.com/post");
  });

  it("rejects other protocols and malformed values", () => {
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("ftp://example.com/file")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
  });
});
