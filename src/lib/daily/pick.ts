import { parseDay } from "../day";

/** Days since 1970 for a calendar date; null for a bad one. In UTC, so daylight-saving days can't skip or repeat. */
export function dayNumber(day: string): number | null {
  const date = parseDay(day);
  return date && Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

/** Whether `day` is within one calendar day of the server's date in UTC, as every time zone's date is. */
export function isNearServerDate(day: string, now: Date): boolean {
  const n = dayNumber(day);
  return n !== null && Math.abs(n - Math.floor(now.getTime() / 86_400_000)) <= 1;
}

/** Where a day falls in a list of `length`: consecutive days walk it in order and wrap. Null for a bad date. */
export function indexForDay(length: number, day: string): number | null {
  const n = dayNumber(day);
  return n === null || length === 0 ? null : ((n % length) + length) % length;
}

/** The entry for a calendar date, or null for a bad date or an empty list. */
export function pickForDay<T>(items: T[], day: string): T | null {
  const i = indexForDay(items.length, day);
  return i === null ? null : items[i];
}
