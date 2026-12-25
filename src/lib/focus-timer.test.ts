import { describe, expect, it } from "vitest";
import {
  DEFAULT_FOCUS_TARGET_MIN,
  MAX_FOCUS_TARGET_MIN,
  MIN_FOCUS_TARGET_MIN,
  createFocusTimer,
  deserializeFocusTimer,
  formatFocusClock,
  getFocusDurationMin,
  getFocusElapsedMs,
  getFocusProgressPercent,
  getFocusRemainingMs,
  getFocusTimerBadge,
  normalizeFocusTargetMin,
  pauseFocusTimer,
  reconcileFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
  stopFocusTimer
} from "./focus-timer";

const START = 1_000_000;

describe("focus timer state helpers", () => {
  it("creates an idle timer with a normalized target", () => {
    expect(createFocusTimer(50)).toEqual({ status: "idle", targetMin: 50, startedAt: null, accumulatedMs: 0 });
    expect(createFocusTimer().targetMin).toBe(DEFAULT_FOCUS_TARGET_MIN);
  });

  it("normalizes target minutes into supported bounds", () => {
    expect(normalizeFocusTargetMin(Number.NaN)).toBe(DEFAULT_FOCUS_TARGET_MIN);
    expect(normalizeFocusTargetMin(1)).toBe(MIN_FOCUS_TARGET_MIN);
    expect(normalizeFocusTargetMin(999)).toBe(MAX_FOCUS_TARGET_MIN);
    expect(normalizeFocusTargetMin(44.6)).toBe(45);
  });

  it("derives elapsed/remaining/progress from wall-clock time", () => {
    const timer = startFocusTimer(25, START);
    const fiveMinutes = 5 * 60_000;

    expect(getFocusElapsedMs(timer, START + fiveMinutes)).toBe(fiveMinutes);
    expect(getFocusRemainingMs(timer, START + fiveMinutes)).toBe(20 * 60_000);
    expect(getFocusProgressPercent(timer, START + fiveMinutes)).toBe(20);
    expect(createFocusTimer().targetMin).toBe(25);
    expect(getFocusRemainingMs(createFocusTimer(), START)).toBe(25 * 60_000);
    expect(getFocusProgressPercent(createFocusTimer(), START)).toBe(0);
  });

  it("pauses, resumes, and preserves accumulated time across a pause", () => {
    const running = startFocusTimer(25, START);
    const paused = pauseFocusTimer(running, START + 10 * 60_000);

    expect(paused).toMatchObject({ status: "paused", startedAt: null, accumulatedMs: 10 * 60_000 });
    expect(getFocusElapsedMs(paused, START + 60 * 60_000)).toBe(10 * 60_000);

    const resumed = resumeFocusTimer(paused, START + 60 * 60_000);
    expect(resumed).toMatchObject({ status: "running", startedAt: START + 60 * 60_000, accumulatedMs: 10 * 60_000 });
    expect(getFocusElapsedMs(resumed, START + 65 * 60_000)).toBe(15 * 60_000);
  });

  it("finishes at the target and caps accumulated time", () => {
    const running = startFocusTimer(25, START);
    const finished = reconcileFocusTimer(running, START + 80 * 60_000);

    expect(finished).toEqual({
      status: "finished",
      targetMin: 25,
      startedAt: null,
      accumulatedMs: 25 * 60_000
    });
    expect(getFocusElapsedMs(finished, START + 80 * 60_000)).toBe(25 * 60_000);
    expect(getFocusDurationMin(finished, START + 80 * 60_000)).toBe(25);
    expect(getFocusRemainingMs(finished, START + 80 * 60_000)).toBe(0);
    expect(getFocusProgressPercent(finished, START + 80 * 60_000)).toBe(100);
  });

  it("re-anchors instead of counting negative time when the clock moves backwards", () => {
    const running = startFocusTimer(25, START);
    const movedBack = reconcileFocusTimer(running, START - 60 * 60_000);

    expect(movedBack.startedAt).toBe(START - 60 * 60_000);
    expect(movedBack.accumulatedMs).toBe(0);
    expect(getFocusElapsedMs(movedBack, START - 60 * 60_000)).toBe(0);
    expect(getFocusElapsedMs(movedBack, START - 60 * 60_000 + 60_000)).toBe(60_000);
  });

  it("handles a running state with a missing startedAt by pausing or finishing", () => {
    const broken = { status: "running" as const, targetMin: 25, startedAt: null, accumulatedMs: 5 * 60_000 };
    expect(reconcileFocusTimer(broken, START)).toMatchObject({ status: "paused", accumulatedMs: 5 * 60_000 });

    const over = { status: "running" as const, targetMin: 25, startedAt: null, accumulatedMs: 30 * 60_000 };
    expect(reconcileFocusTimer(over, START)).toMatchObject({ status: "finished", accumulatedMs: 25 * 60_000 });
  });

  it("stops a running timer as paused and leaves idle/finished unchanged", () => {
    const running = startFocusTimer(25, START);
    expect(stopFocusTimer(running, START + 7 * 60_000)).toMatchObject({
      status: "paused",
      startedAt: null,
      accumulatedMs: 7 * 60_000
    });
    const idle = createFocusTimer();
    expect(stopFocusTimer(idle, START)).toBe(idle);
    const finished = reconcileFocusTimer(running, START + 30 * 60_000);
    expect(stopFocusTimer(finished, START + 30 * 60_000)).toBe(finished);
  });

  it("rounds logged duration to minutes with a floor of 1 and cap at target", () => {
    const running = startFocusTimer(50, START);
    expect(getFocusDurationMin(running, START + 10_000)).toBe(1);
    expect(getFocusDurationMin(running, START + 24 * 60_000 + 40_000)).toBe(25);
    expect(getFocusDurationMin(running, START + 55 * 60_000)).toBe(50);
    expect(getFocusDurationMin(createFocusTimer(), START)).toBe(1);
  });

  it("formats countdown clocks for minutes and hours", () => {
    expect(formatFocusClock(25 * 60_000)).toBe("25:00");
    expect(formatFocusClock(0)).toBe("0:00");
    expect(formatFocusClock(-5000)).toBe("0:00");
    expect(formatFocusClock(61_000)).toBe("1:01");
    expect(formatFocusClock(24 * 60_000 + 59_500)).toBe("25:00");
    expect(formatFocusClock(3 * 60 * 60_000 + 5 * 60_000 + 9_000)).toBe("3:05:09");
  });

  it("describes timer badges for each status", () => {
    expect(getFocusTimerBadge(createFocusTimer(), START)).toBeNull();
    expect(getFocusTimerBadge(startFocusTimer(25, START), START)).toBe("25:00");
    expect(getFocusTimerBadge(pauseFocusTimer(startFocusTimer(25, START), START), START)).toBe("Paused");
    expect(getFocusTimerBadge(reconcileFocusTimer(startFocusTimer(25, START), START + 30 * 60_000), START)).toBe("Done");
  });
});

describe("deserializeFocusTimer", () => {
  const validRunning = JSON.stringify({
    status: "running",
    targetMin: 25,
    startedAt: START,
    accumulatedMs: 0
  });

  it("returns null for empty, malformed, or invalid state", () => {
    expect(deserializeFocusTimer(null, START)).toBeNull();
    expect(deserializeFocusTimer("not json", START)).toBeNull();
    expect(deserializeFocusTimer("null", START)).toBeNull();
    expect(deserializeFocusTimer(JSON.stringify({ status: "weird" }), START)).toBeNull();
    expect(
      deserializeFocusTimer(JSON.stringify({ status: "running", targetMin: 1, startedAt: START, accumulatedMs: 0 }), START)
    ).toBeNull();
    expect(
      deserializeFocusTimer(JSON.stringify({ status: "running", targetMin: 25, startedAt: START, accumulatedMs: -1 }), START)
    ).toBeNull();
    expect(
      deserializeFocusTimer(JSON.stringify({ status: "running", targetMin: 25, startedAt: "nope", accumulatedMs: 0 }), START)
    ).toBeNull();
  });

  it("restores idle, paused, and running timers", () => {
    expect(
      deserializeFocusTimer(JSON.stringify({ status: "idle", targetMin: 50, startedAt: null, accumulatedMs: 0 }), START)
    ).toEqual({ status: "idle", targetMin: 50, startedAt: null, accumulatedMs: 0 });
    expect(
      deserializeFocusTimer(
        JSON.stringify({ status: "paused", targetMin: 25, startedAt: null, accumulatedMs: 10 * 60_000 }),
        START
      )
    ).toEqual({ status: "paused", targetMin: 25, startedAt: null, accumulatedMs: 10 * 60_000 });

    const restored = deserializeFocusTimer(validRunning, START + 5 * 60_000);
    expect(restored).toEqual({ status: "running", targetMin: 25, startedAt: START, accumulatedMs: 0 });
  });

  it("finishes a running timer that passed its target while away and caps duration", () => {
    const restored = deserializeFocusTimer(validRunning, START + 9 * 60 * 60_000);
    expect(restored).toEqual({ status: "finished", targetMin: 25, startedAt: null, accumulatedMs: 25 * 60_000 });
  });

  it("re-anchors a restored running timer when the clock moved backwards", () => {
    const restored = deserializeFocusTimer(validRunning, START - 10 * 60_000);
    expect(restored).toEqual({
      status: "running",
      targetMin: 25,
      startedAt: START - 10 * 60_000,
      accumulatedMs: 0
    });
  });

  it("treats a running timer without startedAt as paused, or finished when past target", () => {
    expect(
      deserializeFocusTimer(
        JSON.stringify({ status: "running", targetMin: 25, startedAt: null, accumulatedMs: 5 * 60_000 }),
        START
      )
    ).toEqual({ status: "paused", targetMin: 25, startedAt: null, accumulatedMs: 5 * 60_000 });
    expect(
      deserializeFocusTimer(
        JSON.stringify({ status: "running", targetMin: 25, startedAt: null, accumulatedMs: 30 * 60_000 }),
        START
      )
    ).toEqual({ status: "finished", targetMin: 25, startedAt: null, accumulatedMs: 25 * 60_000 });
  });
});
