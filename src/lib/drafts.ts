import { readLocalStorage, removeLocalStorage, writeLocalStorage } from "@/lib/storage";

export const JOURNAL_DRAFT_KEY = "soloos:journal-draft:v1";
export const CONTENT_DRAFT_KEY = "soloos:content-new-draft:v1";

export function contentEditDraftKey(ideaId: string): string {
  return `soloos:content-edit-draft:v1:${ideaId}`;
}

/**
 * Parse a locally stored JSON draft defensively: only known string fields survive,
 * and malformed/tampered storage is ignored rather than breaking the form.
 */
export function parseDraft<T extends Record<string, string>>(
  raw: string | null,
  fields: readonly (keyof T & string)[]
): Partial<T> | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const draft: Partial<T> = {};
    for (const field of fields) {
      const candidate = (value as Record<string, unknown>)[field];
      if (typeof candidate === "string") {
        draft[field] = candidate as T[keyof T & string];
      }
    }
    return Object.keys(draft).length ? draft : null;
  } catch {
    return null;
  }
}

export function readDraft<T extends Record<string, string>>(
  key: string,
  fields: readonly (keyof T & string)[]
): Partial<T> | null {
  return parseDraft<T>(readLocalStorage(key), fields);
}

export function saveDraft<T extends Record<string, string>>(key: string, values: T): void {
  writeLocalStorage(key, JSON.stringify(values));
}

export function clearDraft(key: string): void {
  removeLocalStorage(key);
}

export function hasDraftContent(
  values: Record<string, string | undefined>,
  defaults: Record<string, string> = {}
): boolean {
  return Object.entries(values).some(
    ([key, value]) => typeof value === "string" && value !== (defaults[key] ?? "")
  );
}
