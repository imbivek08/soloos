export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type ContentStatus =
  | "IDEA"
  | "DRAFT"
  | "READY_TO_RECORD"
  | "RECORDED"
  | "EDITING"
  | "READY_TO_PUBLISH"
  | "PUBLISHED";

type TaskState = { status: TaskStatus; completedAt: Date | null };
type ContentState = { status: ContentStatus; publishedAt: Date | null };

/**
 * Keep completion timestamps in sync with status transitions:
 * - entering DONE stamps completedAt (unless already stamped)
 * - leaving DONE clears it
 * - edits that don't change status leave the timestamp alone
 * Returns undefined when the caller should leave the field untouched.
 */
export function resolveCompletedAt(
  nextStatus: TaskStatus | undefined,
  existing: TaskState | null | undefined,
  now: Date
): Date | null | undefined {
  if (!nextStatus) return undefined;
  if (nextStatus === "DONE") {
    if (existing?.status === "DONE" && existing.completedAt) return undefined;
    return now;
  }
  if (existing && (existing.status === "DONE" || existing.completedAt)) return null;
  return undefined;
}

/**
 * Same transition rule for publishing content: publishedAt tracks entering and
 * leaving PUBLISHED so weekly reviews count accurate publish dates.
 */
export function resolvePublishedAt(
  nextStatus: ContentStatus | undefined,
  existing: ContentState | null | undefined,
  now: Date
): Date | null | undefined {
  if (!nextStatus) return undefined;
  if (nextStatus === "PUBLISHED") {
    if (existing?.status === "PUBLISHED" && existing.publishedAt) return undefined;
    return now;
  }
  if (existing && (existing.status === "PUBLISHED" || existing.publishedAt)) return null;
  return undefined;
}
