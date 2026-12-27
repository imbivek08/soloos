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

export function urlHostLabel(value: string | null | undefined): string | null {
  const safe = safeHttpUrl(value);
  if (!safe) return null;
  try {
    const host = new URL(safe).hostname.replace(/^www\./i, "");
    return host || null;
  } catch {
    return null;
  }
}
