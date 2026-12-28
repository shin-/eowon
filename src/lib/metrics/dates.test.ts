import { expect, test } from "vitest";
import { dayKey } from "../day";
import { parsePeriod } from "./dates";

const now = new Date(2026, 11, 17, 15, 0); // Thu Dec 17 2026, local

test("dayKey uses local time", () => {
  expect(dayKey(new Date(2026, 11, 7, 23, 59))).toBe("2026-12-07");
  expect(dayKey(new Date(2026, 0, 1, 0, 0))).toBe("2026-01-01");
});

test("week containing 2026-12-17 runs Monday to Sunday", () => {
  const p = parsePeriod("week", "2026-12-17", now);
  expect(p.view).toBe("week");
  expect(p.anchor).toBe("2026-12-17");
  expect(p.days).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  expect(p.label).toBe("Dec 14 – 20, 2026");
  expect(p.prev).toBe("2026-12-07");
  expect(p.next).toBeNull();
});

test("week across a year boundary", () => {
  const p = parsePeriod("week", "2027-01-01", new Date(2027, 5, 1));
  expect(p.anchor).toBe("2027-01-01");
  expect(p.label).toBe("Dec 28, 2026 – Jan 3, 2027");
  expect(p.next).toBe("2027-01-04");
});

test("week across a month boundary", () => {
  expect(parsePeriod("week", "2026-12-02", now).label).toBe("Nov 30 – Dec 6, 2026");
});

test("month view", () => {
  const p = parsePeriod("month", "2026-02-10", now);
  expect(p.anchor).toBe("2026-02-10");
  expect(p.days).toHaveLength(28);
  expect(p.days.at(-1)).toBe("2026-02-28");
  expect(p.label).toBe("February 2026");
  expect(p.prev).toBe("2026-01-01");
  expect(p.next).toBe("2026-03-01");
  expect(parsePeriod("month", "2026-12-01", now).next).toBeNull();
});

test("day view and next", () => {
  const p = parsePeriod("day", "2026-12-16", now);
  expect(p.days).toEqual(["2026-12-16"]);
  expect(p.label).toBe("Wed, Dec 16, 2026");
  expect(p.prev).toBe("2026-12-15");
  expect(p.next).toBe("2026-12-17");
  expect(parsePeriod("day", "2026-12-17", now).next).toBeNull();
});

test("invalid view or date falls back to today's day view", () => {
  for (const [v, d] of [["year", "2026-02-30"], [undefined, undefined], ["day", "abc"], ["week", "2026-13-01"]] as const) {
    const p = parsePeriod(v, d, now);
    expect(p.days).toContain("2026-12-17");
    if (v !== "week") expect(p.view).toBe("day");
  }
});

test("switching views keeps the date", () => {
  let date = "2026-12-16";
  for (const view of ["month", "week", "day"]) date = parsePeriod(view, date, now).anchor;
  expect(date).toBe("2026-12-16");
});
