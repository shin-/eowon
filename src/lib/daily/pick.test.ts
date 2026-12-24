import { expect, test } from "vitest";
import { pickForDay } from "./pick";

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
