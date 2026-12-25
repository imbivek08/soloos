import { describe, expect, it } from "vitest";
import { formatWeekRange, getWeekStart } from "./review";

describe("getWeekStart", () => {
  it("returns Monday local midnight for a mid-week date", () => {
    const now = new Date(2026, 11, 26, 15, 30, 45); // Saturday Dec 26, 2026
    expect(getWeekStart(now)).toEqual(new Date(2026, 11, 21, 0, 0, 0, 0));
  });

  it("keeps Sunday in the week that started the previous Monday", () => {
    const now = new Date(2026, 11, 27, 23, 59); // Sunday Dec 27, 2026
    expect(getWeekStart(now)).toEqual(new Date(2026, 11, 21, 0, 0, 0, 0));
  });

  it("starts a new week on Monday", () => {
    const now = new Date(2026, 11, 28, 8, 15); // Monday Dec 28, 2026
    expect(getWeekStart(now)).toEqual(new Date(2026, 11, 28, 0, 0, 0, 0));
  });

  it("crosses month and year boundaries", () => {
    const now = new Date(2027, 0, 1, 9, 0); // Friday Jan 1, 2027
    expect(getWeekStart(now)).toEqual(new Date(2026, 11, 28, 0, 0, 0, 0));
  });

  it("does not mutate the input date", () => {
    const now = new Date(2026, 11, 26, 15, 30);
    const before = now.getTime();
    getWeekStart(now);
    expect(now.getTime()).toBe(before);
  });
});

describe("formatWeekRange", () => {
  it("formats a range within one month/year", () => {
    expect(formatWeekRange(new Date(2026, 11, 21), new Date(2026, 11, 27))).toBe("Dec 21 – Dec 27, 2026");
  });

  it("formats a range across a year boundary", () => {
    expect(formatWeekRange(new Date(2026, 11, 28), new Date(2027, 0, 3))).toBe("Dec 28 – Jan 3, 2027");
  });
});
