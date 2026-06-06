export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeSearchQuery(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export function searchRegex(query: string): RegExp | null {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return null;
  return new RegExp(escapeRegex(normalized), "i");
}
