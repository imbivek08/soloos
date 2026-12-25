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
});
