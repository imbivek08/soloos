import type { PlanArea } from "@/lib/areas";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Validate a calendar date key (YYYY-MM-DD) without silently normalizing
 * invalid dates like 2026-02-31 into March.
 */
export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function shiftDateKey(dateKey: string, days: number): string {
  if (!isValidDateKey(dateKey)) return localDateKey();
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = String(date.getUTCFullYear()).padStart(4, "0");
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function dateKeyToLocalDate(dateKey: string): Date | null {
  if (!isValidDateKey(dateKey)) return null;
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatDateKey(dateKey: string): string {
  const date = dateKeyToLocalDate(dateKey);
  if (!date) return dateKey;
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

/**
 * The project guardrail: a day that contains study/learning items but no
 * personal or freelance project block is likely to drift away from projects.
 */
export function needsProjectBlock(areas: readonly PlanArea[]): boolean {
  const hasLearning = areas.includes("LEARNING");
  const hasProject = areas.includes("PERSONAL") || areas.includes("FREELANCE");
  return hasLearning && !hasProject;
}
