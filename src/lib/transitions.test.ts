import { describe, expect, it } from "vitest";
import {
  resolveCompletedAt,
  resolveLearningCompletedAt,
  resolvePlanCompletedAt,
  resolvePublishedAt
} from "./transitions";

const NOW = new Date("2026-12-26T10:00:00.000Z");

describe("resolveCompletedAt", () => {
  it("leaves the timestamp untouched when status is omitted", () => {
    expect(resolveCompletedAt(undefined, { status: "DONE", completedAt: NOW }, NOW)).toBeUndefined();
  });

  it("stamps completedAt when a task enters DONE", () => {
    expect(resolveCompletedAt("DONE", { status: "TODO", completedAt: null }, NOW)).toBe(NOW);
    expect(resolveCompletedAt("DONE", { status: "IN_PROGRESS", completedAt: null }, NOW)).toBe(NOW);
  });

  it("fills a missing completedAt for an already-DONE task", () => {
    expect(resolveCompletedAt("DONE", { status: "DONE", completedAt: null }, NOW)).toBe(NOW);
  });

  it("keeps an existing completedAt on repeated DONE updates", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolveCompletedAt("DONE", { status: "DONE", completedAt: earlier }, NOW)).toBeUndefined();
  });

  it("clears completedAt when leaving DONE", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolveCompletedAt("TODO", { status: "DONE", completedAt: earlier }, NOW)).toBeNull();
    expect(resolveCompletedAt("IN_PROGRESS", { status: "DONE", completedAt: earlier }, NOW)).toBeNull();
    expect(resolveCompletedAt("TODO", { status: "TODO", completedAt: earlier }, NOW)).toBeNull();
  });

  it("does not add a clear when the task was never completed", () => {
    expect(resolveCompletedAt("TODO", { status: "TODO", completedAt: null }, NOW)).toBeUndefined();
  });
});

describe("resolvePublishedAt", () => {
  it("leaves the timestamp untouched when status is omitted", () => {
    expect(resolvePublishedAt(undefined, { status: "PUBLISHED", publishedAt: NOW }, NOW)).toBeUndefined();
  });

  it("stamps publishedAt when entering PUBLISHED", () => {
    expect(resolvePublishedAt("PUBLISHED", { status: "READY_TO_PUBLISH", publishedAt: null }, NOW)).toBe(NOW);
  });

  it("keeps an existing publishedAt on repeated PUBLISHED updates", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolvePublishedAt("PUBLISHED", { status: "PUBLISHED", publishedAt: earlier }, NOW)).toBeUndefined();
  });

  it("clears publishedAt when moving back out of PUBLISHED", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolvePublishedAt("DRAFT", { status: "PUBLISHED", publishedAt: earlier }, NOW)).toBeNull();
    expect(resolvePublishedAt("READY_TO_PUBLISH", { status: "READY_TO_PUBLISH", publishedAt: earlier }, NOW)).toBeNull();
  });

  it("does not add a clear when content was never published", () => {
    expect(resolvePublishedAt("DRAFT", { status: "IDEA", publishedAt: null }, NOW)).toBeUndefined();
  });
});

describe("resolvePlanCompletedAt", () => {
  it("stamps when a plan item moves to DONE and leaves omitted status untouched", () => {
    expect(resolvePlanCompletedAt("DONE", { status: "TODO", completedAt: null }, NOW)).toBe(NOW);
    expect(resolvePlanCompletedAt(undefined, { status: "DONE", completedAt: NOW }, NOW)).toBeUndefined();
  });

  it("preserves existing completion and clears when reopening", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolvePlanCompletedAt("DONE", { status: "DONE", completedAt: earlier }, NOW)).toBeUndefined();
    expect(resolvePlanCompletedAt("TODO", { status: "DONE", completedAt: earlier }, NOW)).toBeNull();
    expect(resolvePlanCompletedAt("TODO", { status: "TODO", completedAt: null }, NOW)).toBeUndefined();
  });
});

describe("resolveLearningCompletedAt", () => {
  it("stamps when a learning item is completed and clears when reopened", () => {
    const earlier = new Date("2026-12-20T08:00:00.000Z");
    expect(resolveLearningCompletedAt("COMPLETED", { status: "PRACTICING", completedAt: null }, NOW)).toBe(NOW);
    expect(
      resolveLearningCompletedAt("COMPLETED", { status: "COMPLETED", completedAt: earlier }, NOW)
    ).toBeUndefined();
    expect(resolveLearningCompletedAt("LEARNING", { status: "COMPLETED", completedAt: earlier }, NOW)).toBeNull();
    expect(resolveLearningCompletedAt(undefined, { status: "COMPLETED", completedAt: earlier }, NOW)).toBeUndefined();
    expect(resolveLearningCompletedAt("LEARNING", { status: "PLANNED", completedAt: null }, NOW)).toBeUndefined();
  });
});
