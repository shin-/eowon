import { expect, test } from "vitest";
import daily from "../../../data/daily.json";
import { getDaily } from "./data";
import { MAX_WORDS, MIN_WORDS, type DailyEntry } from "./select";

const entries = daily as DailyEntry[];

test("a year or more of unique characters", () => {
  expect(entries.length).toBeGreaterThan(365);
  expect(new Set(entries.map((e) => e.hanja)).size).toBe(entries.length);
});

test("every entry is complete, and every word uses its character", () => {
  for (const e of entries) {
    const ok =
      e.sounds.length > 0 && e.meaning !== "" && e.words.length >= MIN_WORDS && e.words.length <= MAX_WORDS &&
      e.words.every((w) => w.word && w.gloss && w.origin.includes(e.hanja));
    expect(ok, e.hanja).toBe(true);
  }
});

test("getDaily marks the character and its syllable in each word", () => {
  const e = getDaily("2026-12-23")!;
  for (const w of e.words) for (const i of w.highlight.origin) expect(Array.from(w.origin)[i]).toBe(e.hanja);
  expect(e.words.some((w) => w.highlight.word.length > 0)).toBe(true);
  expect(getDaily("nope")).toBeNull();
});
