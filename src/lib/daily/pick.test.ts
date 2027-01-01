import { expect, test } from "vitest";
import { isNearServerDate, pickForDay } from "./pick";

const items = ["a", "b", "c", "d", "e"];
const at = (day: string) => items.indexOf(pickForDay(items, day)!);

test("every day advances by exactly one, across DST, leap day and year end", () => {
  for (const [a, b] of [["2026-03-07", "2026-03-08"], ["2026-03-08", "2026-03-09"], ["2026-11-01", "2026-11-02"], ["2028-02-29", "2028-03-01"], ["2026-12-31", "2027-01-01"]]) {
    expect(at(b)).toBe((at(a) + 1) % items.length);
  }
});

test("dates before 1970 still pick an entry", () => expect(at("1969-12-30")).toBeGreaterThanOrEqual(0));

test("bad dates and an empty list give null", () => {
  for (const d of ["", "abc", "2026-02-30", "2026-1-1"]) expect(pickForDay(items, d)).toBeNull();
  expect(pickForDay([], "2026-12-23")).toBeNull();
});

test("a day may be one calendar day from the server's UTC date, no more", () => {
  const now = new Date("2026-12-31T23:59:00Z");
  for (const day of ["2026-12-30", "2026-12-31", "2027-01-01"]) expect(isNearServerDate(day, now), day).toBe(true);
  for (const day of ["2026-12-29", "2027-01-02", "nope"]) expect(isNearServerDate(day, now), day).toBe(false);
});

test("a correct clock is accepted in every time zone, at every hour", () => {
  for (let h = 0; h < 24; h++) {
    const now = new Date(Date.UTC(2026, 11, 31, h, 30));
    for (let offset = -12; offset <= 14; offset++) {
      const local = new Date(now.getTime() + offset * 3_600_000).toISOString().slice(0, 10);
      expect(isNearServerDate(local, now), `UTC${offset} at ${h}:30`).toBe(true);
    }
  }
});
