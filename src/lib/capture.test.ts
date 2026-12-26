import { describe, expect, it } from "vitest";
import { captureSchema } from "./capture";

describe("captureSchema", () => {
  it("accepts each supported capture type", () => {
    for (const kind of ["WORK_NOTE", "CONTENT_IDEA", "TASK", "LEARNING"] as const) {
      expect(captureSchema.safeParse({ text: "Captured progress", kind }).success).toBe(true);
    }
  });

  it("rejects empty text and unsupported capture types", () => {
    expect(captureSchema.safeParse({ text: " ", kind: "TASK" }).success).toBe(false);
    expect(captureSchema.safeParse({ text: "A task", kind: "UNKNOWN" }).success).toBe(false);
  });

  it("rejects whitespace-only text", () => {
    expect(captureSchema.safeParse({ text: "  ", kind: "WORK_NOTE" }).success).toBe(false);
  });

  it("accepts text up to 5000 characters", () => {
    const longText = "A".repeat(5000);
    expect(captureSchema.safeParse({ text: longText, kind: "TASK" }).success).toBe(true);
  });

  it("rejects text longer than 5000 characters", () => {
    const longText = "A".repeat(5001);
    expect(captureSchema.safeParse({ text: longText, kind: "TASK" }).success).toBe(false);
  });

  it("accepts each kind with different text content", () => {
    const testCases = [
      { text: "Work note about progress", kind: "WORK_NOTE" },
      { text: "Content idea for video", kind: "CONTENT_IDEA" },
      { text: "Finish user authentication", kind: "TASK" },
      { text: "Just learned about hooks", kind: "LEARNING" },
    ];

    for (const { text, kind } of testCases) {
      expect(captureSchema.safeParse({ text, kind }).success).toBe(true);
    }
  });

  it("accepts an optional trimmed projectId and rejects empty values", () => {
    expect(captureSchema.safeParse({ text: "Task", kind: "TASK", projectId: "proj_1" }).success).toBe(true);
    expect(captureSchema.safeParse({ text: "Task", kind: "TASK", projectId: "  " }).success).toBe(false);
    expect(captureSchema.safeParse({ text: "Task", kind: "TASK", projectId: "" }).success).toBe(false);
    expect(captureSchema.safeParse({ text: "Task", kind: "TASK", projectId: 123 }).success).toBe(false);
  });
});