import { describe, expect, it } from "vitest";
import { hasDraftContent, parseDraft } from "./drafts";

const fields = ["summary", "details"] as const;
type Draft = { summary: string; details: string };

describe("parseDraft", () => {
  it("returns null for missing or malformed JSON", () => {
    expect(parseDraft<Draft>(null, fields)).toBeNull();
    expect(parseDraft<Draft>("", fields)).toBeNull();
    expect(parseDraft<Draft>("not json", fields)).toBeNull();
    expect(parseDraft<Draft>("null", fields)).toBeNull();
    expect(parseDraft<Draft>("[]", fields)).toBeNull();
  });

  it("keeps only known string fields", () => {
    const raw = JSON.stringify({
      summary: "Wired quick capture",
      details: "Added a project picker",
      ignored: "drop me",
      wrongType: 42
    });
    expect(parseDraft<Draft>(raw, fields)).toEqual({
      summary: "Wired quick capture",
      details: "Added a project picker"
    });
    expect(parseDraft<Draft>(JSON.stringify({ summary: "Only summary", extra: true }), fields)).toEqual({
      summary: "Only summary"
    });
  });

  it("returns null when no known string fields are present", () => {
    expect(parseDraft<Draft>(JSON.stringify({ ignored: "x", summary: 12 }), fields)).toBeNull();
  });
});

describe("hasDraftContent", () => {
  it("detects values that differ from defaults", () => {
    expect(hasDraftContent({ summary: "", duration: "" }, { summary: "", duration: "" })).toBe(false);
    expect(hasDraftContent({ summary: "", duration: "45" }, { summary: "", duration: "" })).toBe(true);
    expect(hasDraftContent({ summary: "Something" }, { summary: "" })).toBe(true);
    expect(hasDraftContent({}, {})).toBe(false);
  });

  it("compares changed select defaults", () => {
    expect(hasDraftContent({ format: "SHORT_VIDEO" }, { format: "SHORT_VIDEO" })).toBe(false);
    expect(hasDraftContent({ format: "THREAD" }, { format: "SHORT_VIDEO" })).toBe(true);
  });
});
