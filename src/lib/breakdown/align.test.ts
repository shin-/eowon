import { expect, test } from "vitest";
import { alignWord, hanjaAtWordPositions, matchesReading, type Breakdown } from "./align";

const chars = (b: Breakdown) =>
  b.aligned ? b.segments.map((s) => (s.kind === "hanja" ? `${s.char}${s.syllable}` : `[${s.text}]`)) : null;

test("학교 學校", () => expect(chars(alignWord("학교", "學校"))).toEqual(["學학", "校교"]));

test("hybrid 공부하다 工夫하다", () =>
  expect(chars(alignWord("공부하다", "工夫하다"))).toEqual(["工공", "夫부", "[하다]"]));

test("hybrid with native part first: 하늘색 하늘色", () =>
  expect(chars(alignWord("하늘색", "하늘色"))).toEqual(["[하늘]", "色색"]));

test("hybrid with native part in the middle: 여자아이 女子아이", () =>
  expect(chars(alignWord("여자아이", "女子아이"))).toEqual(["女여", "子자", "[아이]"]));

test("initial-sound rule 여자 女子 shows dict reading", () => {
  const b = alignWord("여자", "女子");
  expect(b.aligned && b.segments[0]).toMatchObject({ syllable: "여", dictReading: "녀" });
});

test("no dictReading when a reading matches exactly", () => {
  const b = alignWord("학교", "學校");
  expect(b.aligned && b.segments[0]).not.toHaveProperty("dictReading");
});

test("비율 比率 (률→율 mid-word)", () => expect(alignWord("비율", "比率").aligned).toBe(true));

test("separators stripped", () => expect(chars(alignWord("발전", "發^展"))).toEqual(["發발", "展전"]));

test("spaces in multi-word headwords are ignored", () =>
  expect(chars(alignWord("여자 대학", "女子大學"))).toEqual(["女여", "子자", "大대", "學학"]));

test("length mismatch falls back", () =>
  expect(alignWord("발전", "發展的")).toEqual({ aligned: false, hanja: "發展的" }));

test("wrong reading falls back", () => expect(alignWord("학교", "學生").aligned).toBe(false));

test("native text that differs falls back", () => expect(alignWord("공부하다", "工夫되다").aligned).toBe(false));

test("gloss attached from Unihan", () => {
  const b = alignWord("발전", "發展");
  expect(b.aligned && b.segments[0].kind === "hanja" && b.segments[0].gloss).toMatch(/issue|emit/);
});

test("matchesReading: initial-sound rule variants", () => {
  expect(matchesReading("여", "녀")).toBe(true); // ㄴ→ㅇ before ㅕ
  expect(matchesReading("이", "리")).toBe(true); // ㄹ→ㅇ before ㅣ
  expect(matchesReading("노", "로")).toBe(true); // ㄹ→ㄴ before ㅗ
  expect(matchesReading("율", "률")).toBe(true);
  expect(matchesReading("학", "학")).toBe(true);
  expect(matchesReading("나", "다")).toBe(false);
  expect(matchesReading("어", "너")).toBe(false); // ㄴ→ㅇ only before i/y vowels
});

test("hanjaAtWordPositions maps syllables to hanja and skips spaces/native", () => {
  expect(hanjaAtWordPositions("여자 대학", alignWord("여자 대학", "女子大學"))).toEqual(["女", "子", null, "大", "學"]);
  expect(hanjaAtWordPositions("공부하다", alignWord("공부하다", "工夫하다"))).toEqual(["工", "夫", null, null]);
  expect(hanjaAtWordPositions("발전", alignWord("발전", "發展的"))).toEqual([null, null]);
});
