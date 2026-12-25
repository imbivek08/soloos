export const FOCUS_TIMER_STORAGE_KEY = "soloos:focus-timer:v1";
export const DEFAULT_FOCUS_TARGET_MIN = 25;
export const MIN_FOCUS_TARGET_MIN = 5;
export const MAX_FOCUS_TARGET_MIN = 180;
export const FOCUS_TARGET_PRESETS = [25, 50, 90] as const;

export type FocusTimerStatus = "idle" | "running" | "paused" | "finished";

export type FocusTimerState = {
  status: FocusTimerStatus;
  targetMin: number;
  startedAt: number | null;
  accumulatedMs: number;
};

const MS_PER_MINUTE = 60_000;

export function normalizeFocusTargetMin(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FOCUS_TARGET_MIN;
  return Math.min(MAX_FOCUS_TARGET_MIN, Math.max(MIN_FOCUS_TARGET_MIN, Math.round(value)));
}

export function createFocusTimer(targetMin = DEFAULT_FOCUS_TARGET_MIN): FocusTimerState {
  return {
    status: "idle",
    targetMin: normalizeFocusTargetMin(targetMin),
    startedAt: null,
    accumulatedMs: 0
  };
}

export function startFocusTimer(targetMin: number, now: number): FocusTimerState {
  return {
    status: "running",
    targetMin: normalizeFocusTargetMin(targetMin),
    startedAt: now,
    accumulatedMs: 0
  };
}

function targetMs(targetMin: number): number {
  return targetMin * MS_PER_MINUTE;
}

/**
 * Elapsed time is derived from timestamps (not incremented by interval ticks), so throttled
 * background tabs do not drift and restoring from storage reflects real elapsed time.
 */
export function getFocusElapsedMs(state: FocusTimerState, now: number): number {
  if (state.status === "idle") return 0;
  const limit = targetMs(state.targetMin);
  let elapsed = Math.max(0, state.accumulatedMs);
  if (state.status === "running" && state.startedAt !== null) {
    const delta = now - state.startedAt;
    if (delta > 0) elapsed += delta;
  }
  return Math.min(limit, elapsed);
}

export function getFocusRemainingMs(state: FocusTimerState, now: number): number {
  if (state.status === "idle") return targetMs(state.targetMin);
  return Math.max(0, targetMs(state.targetMin) - getFocusElapsedMs(state, now));
}

export function getFocusProgressPercent(state: FocusTimerState, now: number): number {
  if (state.status === "idle") return 0;
  return Math.min(100, Math.max(0, (getFocusElapsedMs(state, now) / targetMs(state.targetMin)) * 100));
}

export function getFocusDurationMin(state: FocusTimerState, now: number): number {
  const elapsed = getFocusElapsedMs(state, now);
  const minutes = Math.round(elapsed / MS_PER_MINUTE);
  return Math.min(MAX_FOCUS_TARGET_MIN, Math.max(1, minutes));
}

export function reconcileFocusTimer(state: FocusTimerState, now: number): FocusTimerState {
  if (state.status !== "running") return state;
  const limit = targetMs(state.targetMin);

  if (state.startedAt === null) {
    const elapsed = Math.min(limit, Math.max(0, state.accumulatedMs));
    return {
      ...state,
      status: elapsed >= limit ? "finished" : "paused",
      startedAt: null,
      accumulatedMs: elapsed
    };
  }

  // Wall clock moved backwards (manual adjustment, NTP correction, timezone change):
  // re-anchor instead of getting stuck with a negative delta or losing the accumulated time.
  if (now < state.startedAt) {
    return { ...state, startedAt: now };
  }

  const elapsed = Math.max(0, state.accumulatedMs) + (now - state.startedAt);
  if (elapsed >= limit) {
    // Cap at the block target; a laptop asleep past the target should not log overnight time.
    return { ...state, status: "finished", startedAt: null, accumulatedMs: limit };
  }
  return state;
}

export function pauseFocusTimer(state: FocusTimerState, now: number): FocusTimerState {
  if (state.status !== "running") return state;
  const reconciled = reconcileFocusTimer(state, now);
  if (reconciled.status !== "running") return reconciled;
  return {
    ...reconciled,
    status: "paused",
    startedAt: null,
    accumulatedMs: getFocusElapsedMs(reconciled, now)
  };
}

export function resumeFocusTimer(state: FocusTimerState, now: number): FocusTimerState {
  if (state.status !== "paused") return state;
  const limit = targetMs(state.targetMin);
  if (getFocusElapsedMs(state, now) >= limit) {
    return { ...state, status: "finished", startedAt: null, accumulatedMs: limit };
  }
  return { ...state, status: "running", startedAt: now };
}

export function stopFocusTimer(state: FocusTimerState, now: number): FocusTimerState {
  if (state.status === "idle" || state.status === "finished") return state;
  const reconciled = reconcileFocusTimer(state, now);
  if (reconciled.status !== "running") return reconciled;
  return {
    ...reconciled,
    status: "paused",
    startedAt: null,
    accumulatedMs: getFocusElapsedMs(reconciled, now)
  };
}

export function formatFocusClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

export function getFocusTimerBadge(state: FocusTimerState, now: number): string | null {
  if (state.status === "running") return formatFocusClock(getFocusRemainingMs(state, now));
  if (state.status === "paused") return "Paused";
  if (state.status === "finished") return "Done";
  return null;
}

/**
 * Restore a timer from localStorage, tolerating malformed data, stale sessions, and clock changes.
 * A running timer restored after its target is finished and capped at the target duration.
 */
export function deserializeFocusTimer(raw: string | null, now: number): FocusTimerState | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const { status, targetMin, startedAt, accumulatedMs } = candidate;
  if (status !== "idle" && status !== "running" && status !== "paused" && status !== "finished") {
    return null;
  }
  if (
    typeof targetMin !== "number" ||
    !Number.isFinite(targetMin) ||
    targetMin < MIN_FOCUS_TARGET_MIN ||
    targetMin > MAX_FOCUS_TARGET_MIN
  ) {
    return null;
  }
  if (startedAt !== null && (typeof startedAt !== "number" || !Number.isFinite(startedAt))) {
    return null;
  }
  if (typeof accumulatedMs !== "number" || !Number.isFinite(accumulatedMs) || accumulatedMs < 0) {
    return null;
  }

  const limit = targetMs(targetMin);
  const normalizedAccumulated = Math.min(limit, accumulatedMs);

  if (status === "idle") return createFocusTimer(targetMin);
  if (status === "finished") {
    return { status: "finished", targetMin, startedAt: null, accumulatedMs: limit };
  }
  if (status === "paused") {
    return { status: "paused", targetMin, startedAt: null, accumulatedMs: normalizedAccumulated };
  }

  if (startedAt === null) {
    return normalizedAccumulated >= limit
      ? { status: "finished", targetMin, startedAt: null, accumulatedMs: limit }
      : { status: "paused", targetMin, startedAt: null, accumulatedMs: normalizedAccumulated };
  }

  // Clock moved backwards while the page was away: anchor from now instead of producing negative time.
  const effectiveStartedAt = startedAt > now ? now : startedAt;
  const elapsed = normalizedAccumulated + Math.max(0, now - effectiveStartedAt);
  if (elapsed >= limit) {
    return { status: "finished", targetMin, startedAt: null, accumulatedMs: limit };
  }

  return { status: "running", targetMin, startedAt: effectiveStartedAt, accumulatedMs: normalizedAccumulated };
}
