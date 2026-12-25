export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value || !isHttpUrl(value)) return null;
  return value;
}
