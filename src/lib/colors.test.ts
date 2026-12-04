import { expect, test } from "vitest";
import { alignOrigins } from "./breakdown/align";
import { assignColors, headwordColors, PALETTE } from "./colors";

const b = (w: string, o: string) => alignOrigins(w, o);

test("palette has ten distinct colors", () => {
  expect(PALETTE).toHaveLength(10);
  expect(new Set(PALETTE).size).toBe(10);
});

test("first-appearance order, shared char keeps one color across spellings", () => {
  const c = assignColors(b("어원", "語源/語原"));
  expect([c.get("語"), c.get("源"), c.get("原")]).toEqual([0, 1, 2]);
});

test("six distinct characters use colors 0..5", () => {
  expect(assignColors(b("여자 고등학교", "女子高等學校")).get("校")).toBe(5);
});

test("eleventh distinct character wraps to color 0", () => {
  // 學 校 生 活 女 子 高 等 -> 0..7; 大 8, 門 9; 國 is the 11th distinct char -> 0
  const c = assignColors([...b("학교생활", "學校生活"), ...b("여자 고등", "女子高等"), ...b("대문국", "大門國")]);
  expect([c.get("門"), c.get("國")]).toEqual([9, 0]);
});

test("assignColors continues from an existing page map, keeping earlier colors", () => {
  const page = assignColors(b("인도", "印度"));
  const c = assignColors(b("인도", "引渡"), page);
  expect(Object.fromEntries(c)).toEqual({ 印: 0, 度: 1, 引: 2, 渡: 3 });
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
