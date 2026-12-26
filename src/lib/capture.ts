import { z } from "zod";

export const captureSchema = z.object({
  text: z.string().trim().min(1).max(5000),
  kind: z.enum(["WORK_NOTE", "CONTENT_IDEA", "TASK", "LEARNING"]),
  projectId: z.string().trim().min(1).optional()
});
