import { z } from "zod";

export const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .trim()
    .min(1, "DATABASE_URL is required")
    .refine(
      value => value.startsWith("postgres://") || value.startsWith("postgresql://"),
      "DATABASE_URL must be a PostgreSQL connection string"
    ),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().trim().url("BETTER_AUTH_URL must be a valid URL")
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env) {
  return envSchema.safeParse(source);
}

export function formatEnvIssues(issues: z.ZodIssue[]): string {
  return issues
    .map(issue => {
      const key = issue.path.join(".") || "environment";
      return `- ${key}: ${issue.message}`;
    })
    .join("\n");
}

export function getEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = parseEnv(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${formatEnvIssues(parsed.error.issues)}`);
  }
  return parsed.data;
}
