import { parseDay } from "../day";

/** The entry for a calendar date: consecutive days walk the list in order and wrap. Null for a bad date. */
export function pickForDay<T>(items: T[], day: string): T | null {
  const date = parseDay(day);
  if (!date || items.length === 0) return null;
  // Counted in UTC so daylight-saving days (23 or 25 hours) can't skip or repeat an entry.
  const n = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return items[((n % items.length) + items.length) % items.length];
}
