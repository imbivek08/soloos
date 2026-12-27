export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type ContentStatus =
  | "IDEA"
  | "DRAFT"
  | "READY_TO_RECORD"
  | "RECORDED"
  | "EDITING"
  | "READY_TO_PUBLISH"
  | "PUBLISHED";
export type PlanStatus = "TODO" | "DONE";
export type LearningStatus = "PLANNED" | "LEARNING" | "PRACTICING" | "COMPLETED";

type CompletionStateWith<Field extends string> = { status: string } & Record<Field, Date | null>;

/**
 * Keep completion-style timestamps in sync with status transitions:
 * - entering the final status stamps the timestamp (unless already stamped)
 * - leaving it clears the timestamp
 * - edits that don't change status leave the timestamp alone
 * Returns undefined when the caller should leave the field untouched.
 */
function resolveCompletionTimestamp<Status extends string, Field extends string>(
  finalStatus: Status,
  timestampField: Field,
  nextStatus: Status | undefined,
  existing: CompletionStateWith<Field> | null | undefined,
  now: Date
): Date | null | undefined {
  if (!nextStatus) return undefined;
  const currentStamp = existing?.[timestampField] ?? null;
  if (nextStatus === finalStatus) {
    if (existing?.status === finalStatus && currentStamp) return undefined;
    return now;
  }
  if (existing && (existing.status === finalStatus || currentStamp)) return null;
  return undefined;
}

export function resolveCompletedAt(
  nextStatus: TaskStatus | undefined,
  existing: { status: TaskStatus; completedAt: Date | null } | null | undefined,
  now: Date
): Date | null | undefined {
  return resolveCompletionTimestamp("DONE", "completedAt", nextStatus, existing, now);
}

export function resolvePublishedAt(
  nextStatus: ContentStatus | undefined,
  existing: { status: ContentStatus; publishedAt: Date | null } | null | undefined,
  now: Date
): Date | null | undefined {
  return resolveCompletionTimestamp("PUBLISHED", "publishedAt", nextStatus, existing, now);
}

export function resolvePlanCompletedAt(
  nextStatus: PlanStatus | undefined,
  existing: { status: PlanStatus; completedAt: Date | null } | null | undefined,
  now: Date
): Date | null | undefined {
  return resolveCompletionTimestamp("DONE", "completedAt", nextStatus, existing, now);
}

export function resolveLearningCompletedAt(
  nextStatus: LearningStatus | undefined,
  existing: { status: LearningStatus; completedAt: Date | null } | null | undefined,
  now: Date
): Date | null | undefined {
  return resolveCompletionTimestamp("COMPLETED", "completedAt", nextStatus, existing, now);
}
