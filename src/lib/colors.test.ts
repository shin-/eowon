import { expect, test } from "vitest";
import { alignOrigins } from "./breakdown/align";
import { assignColors, headwordColors, PALETTE } from "./colors";

const b = (w: string, o: string) => alignOrigins(w, o);

test("palette has six distinct colors", () => {
  expect(PALETTE).toHaveLength(6);
  expect(new Set(PALETTE).size).toBe(6);
});

test("first-appearance order, shared char keeps one color across spellings", () => {
  const c = assignColors(b("어원", "語源/語原"));
  expect([c.get("語"), c.get("源"), c.get("原")]).toEqual([0, 1, 2]);
});

test("six distinct characters use colors 0..5", () => {
  expect(assignColors(b("여자 고등학교", "女子高等學校")).get("校")).toBe(5);
});

test("seventh distinct character wraps to color 0", () => {
  // 學 校 生 活 女 子 -> 0..5; 大 is the 7th distinct char -> 0
  const c = assignColors([...b("학교생활", "學校生活"), ...b("여자대학", "女子大學")]);
  expect(c.get("大")).toBe(0);
});

test("no origin -> no colors", () => expect(assignColors(b("하늘", "")).size).toBe(0));

test("unaligned and native segments get no color", () => {
  expect(assignColors(b("발전", "發展的")).size).toBe(0);
  expect([...assignColors(b("공부하다", "工夫하다")).keys()]).toEqual(["工", "夫"]);
});

test("headwordColors colors only syllables all spellings agree on", () => {
  const bd = b("어원", "語源/語原");
  expect(headwordColors("어원", bd, assignColors(bd))).toEqual([0, null]);
  const one = b("여자 대학", "女子大學");
  expect(headwordColors("여자 대학", one, assignColors(one))).toEqual([0, 1, null, 2, 3]);
});

test("headwordColors with no aligned spelling is all null", () => {
  const bd = b("발전", "發展的");
  expect(headwordColors("발전", bd, assignColors(bd))).toEqual([null, null]);
});

test("light mode uses the 700 shade (≥ ~5:1 on white for small text), dark mode the 400 shade", () => {
  for (const c of PALETTE) expect(c).toMatch(/^text-(\w+)-700 dark:text-\1-400$/);
});
