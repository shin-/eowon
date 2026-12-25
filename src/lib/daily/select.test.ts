import { expect, test } from "vitest";
import type { DictEntry } from "../krdict/types";
import { cleanMeaning, selectWords, shuffle } from "./select";

const e = (word: string, origin: string | null, glosses: string[] = ["g"]): DictEntry => ({
  id: `${word}${origin}`, word, supNo: 0, origin, pos: "", glosses,
});
const words = (levels: DictEntry[][], h = "發", max?: number) => selectWords(levels, h, max).map((w) => w.word);

test("easiest level first, dictionary order inside a level", () => {
  expect(words([[e("출발", "出發")], [e("개발", "開發"), e("발전", "發展")], [e("발상", "發想")]])).toEqual(["출발", "개발", "발전", "발상"]);
});

test("derived forms merge into the noun, at the easiest level and earliest position", () => {
  const levels = [[e("출발하다", "出發하다")], [e("발표", "發表"), e("출발", "出發", ["departure"]), e("출발되다", "出發되다")]];
  expect(selectWords(levels, "發")).toEqual([
    { word: "출발", origin: "出發", gloss: "departure" },
    { word: "발표", origin: "發表", gloss: "g" },
  ]);
});

test("derived forms without a listed noun appear once", () => {
  expect(words([[e("재발하다", "再發하다"), e("재발되다", "再發되다")]])).toEqual(["재발하다"]);
});

test("a noun that merely ends like a suffix is untouched", () => {
  expect(words([[e("하다", null), e("발하다", "發하다")]])).toEqual(["발하다"]);
});

test("homographs with different Hanja both stay; exact duplicates collapse", () => {
  expect(words([[e("부인", "夫人"), e("부인", "婦人"), e("부인", "夫人")]], "人")).toEqual(["부인", "부인"]);
});

test("skips entries without a gloss, phrases, and entries lacking the Hanja", () => {
  expect(words([[e("발견", "發見", []), e("발전 기금", "發展基金"), e("학교", "學校"), e("하늘", null), e("발음", "發音")]])).toEqual(["발음"]);
});

test("cut to max", () => {
  const many = Array.from({ length: 20 }, (_, i) => e(`발${i}`, `發${i}`));
  expect(words([many])).toHaveLength(15);
  expect(words([many], "發", 3)).toHaveLength(3);
});

test("cleanMeaning drops radical notes", () => {
  expect(cleanMeaning("dragon; Kangxi radical 212")).toBe("dragon");
  expect(cleanMeaning("dog; radical number 94")).toBe("dog");
  expect(cleanMeaning("Kangxi radical 1")).toBeUndefined();
  expect(cleanMeaning(undefined)).toBeUndefined();
});

test("shuffle is a deterministic permutation", () => {
  const xs = Array.from({ length: 50 }, (_, i) => i);
  expect(shuffle(xs, 1)).toEqual(shuffle(xs, 1));
  expect(shuffle(xs, 1)).not.toEqual(xs);
  expect([...shuffle(xs, 1)].sort((a, b) => a - b)).toEqual(xs);
});

test("prefixes and suffixes are not words", () => {
  expect(words([[e("-발", "發"), e("발-", "發"), e("출발", "出發")]])).toEqual(["출발"]);
});

test("meanings drop astronomy and divination notes", () => {
  expect(cleanMeaning("a star, planet; 25th lunar mansion, determinative star α Hydrae (Alphard)")).toBe("a star, planet");
  expect(cleanMeaning("profit, benefit; trigram ☰; hexagram ䷩")).toBe("profit, benefit");
});
