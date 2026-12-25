/**
 * Weekly review window: Monday 00:00 local time through "now".
 * Using server local time matches the dashboard's local-midnight "today" boundaries.
 */
export function getWeekStart(now: Date): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

export function formatWeekRange(start: Date, end: Date): string {
  const startLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(start);
  const endLabel = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(end);
  return `${startLabel} – ${endLabel}`;
}
