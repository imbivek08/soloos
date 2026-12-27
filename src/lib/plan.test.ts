import { describe, expect, it } from "vitest";
import {
  dateKeyToLocalDate,
  formatDateKey,
  isValidDateKey,
  localDateKey,
  needsProjectBlock,
  shiftDateKey
} from "./plan";
import { isJournalCategory, isPlanArea, isProjectKind, isProjectPlanArea } from "./areas";

describe("plan date helpers", () => {
  it("formats a local date key with zero padding", () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(localDateKey(new Date(2026, 11, 26, 0, 1))).toBe("2026-12-26");
  });

  it("validates real calendar dates and rejects malformed values", () => {
    expect(isValidDateKey("2026-12-26")).toBe(true);
    expect(isValidDateKey("2028-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("2026-2-5")).toBe(false);
    expect(isValidDateKey("")).toBe(false);
  });

  it("shifts date keys across months and years", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDateKey("not-a-date", 1)).toBe(localDateKey());
  });

  it("converts and formats valid date keys", () => {
    const date = dateKeyToLocalDate("2026-12-26");
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(11);
    expect(date?.getDate()).toBe(26);
    expect(dateKeyToLocalDate("2026-02-31")).toBeNull();
    expect(formatDateKey("invalid")).toBe("invalid");
    expect(formatDateKey("2026-12-26")).toContain("2026");
  });
});

describe("needsProjectBlock", () => {
  it("flags study-only days and non-learning days", () => {
    expect(needsProjectBlock([])).toBe(false);
    expect(needsProjectBlock(["READING", "WRITING"])).toBe(false);
    expect(needsProjectBlock(["LEARNING", "CONTENT"])).toBe(true);
  });

  it("is satisfied when any personal or freelance project block exists", () => {
    expect(needsProjectBlock(["LEARNING", "PERSONAL"])).toBe(false);
    expect(needsProjectBlock(["LEARNING", "FREELANCE", "READING"])).toBe(false);
  });
});

describe("area guards", () => {
  it("recognizes valid project kinds, journal categories, and plan areas", () => {
    expect(isProjectKind("PERSONAL")).toBe(true);
    expect(isProjectKind("FREELANCE")).toBe(true);
    expect(isProjectKind("CLIENT")).toBe(false);
    expect(isJournalCategory("READING")).toBe(true);
    expect(isJournalCategory("STUDY")).toBe(false);
    expect(isPlanArea("PERSONAL")).toBe(true);
    expect(isPlanArea("BUSY")).toBe(false);
  });

  it("only treats personal and freelance plan areas as project areas", () => {
    expect(isProjectPlanArea("PERSONAL")).toBe(true);
    expect(isProjectPlanArea("FREELANCE")).toBe(true);
    expect(isProjectPlanArea("LEARNING")).toBe(false);
    expect(isProjectPlanArea("CONTENT")).toBe(false);
    expect(isProjectPlanArea("READING")).toBe(false);
    expect(isProjectPlanArea("WRITING")).toBe(false);
  });
});
