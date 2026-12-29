import { expect, test } from "vitest";
import type { ExportEntry } from "../daily/export";
import { buildPuzzles } from "./puzzles";

const e = (word: string, origin: string | null, gloss: string, level = "초급", examples: string[] = []): ExportEntry => ({
  id: word, word, origin, supNo: 0, pos: "", glosses: gloss ? [gloss] : [], level, examples,
});
/** An entry whose examples use `word` n times. */
const uses = (word: string, n: number) => e("예문", null, "", "없음", Array(n).fill(`${word}을 보다`));
const words = (entries: ExportEntry[]) => buildPuzzles(entries).map((round) => round.map((p) => p.word));

test("beginner and intermediate words go to round 1, advanced to round 2, ungraded nowhere", () => {
  const all = [e("친절", "親切", "kindness"), e("발전", "發展", "development", "중급"), e("곤충", "昆蟲", "insect", "고급"), e("학교", "學校", "school", "없음"), uses("곤충", 11)];
  expect(words(all)).toEqual([["친절", "발전"], ["곤충"]]);
});

test("advanced words need 11 uses in the examples", () => {
  expect(words([e("곤충", "昆蟲", "insect", "고급"), uses("곤충", 10)])[1]).toEqual([]);
  expect(words([e("곤충", "昆蟲", "insect", "고급"), uses("곤충", 11)])[1]).toEqual(["곤충"]);
});

test("an advanced word sharing its spelling with another word is left out", () => {
  expect(words([e("비행", "卑行", "wrongdoing", "고급"), e("비행", "飛行", "flight", "고급"), uses("비행", 50)])[1]).toEqual([]);
});

test.each([
  ["one syllable", e("산", "山", "mountain")],
  ["five syllables", e("고등학교생", "高等學校生", "student")],
  ["part native", e("공부하다", "工夫하다", "study")],
  ["two spellings", e("신세", "身世/身勢", "condition")],
  ["no translation", e("친절", "親切", "")],
  ["irregular reading", e("숫자", "數字", "number")],
  ["explicit", e("매춘", "賣春", "prostitution")],
  ["translation is the Korean sound", e("전세", "傳貰", "jeonse")],
])("left out: %s", (_, entry) => expect(words([entry])).toEqual([[], []]));

test("a corrected translation replaces krdict's", () => {
  expect(buildPuzzles([e("고전", "古典", "convenience; customary")])[0][0].gloss).toBe("classics; old book");
});

test("the given character is in the word once, and the choice is stable", () => {
  const pick = () => buildPuzzles([e("매일매주", "每日每週", "all the time")])[0][0].hanja;
  expect(["日", "週"]).toContain(pick());
  expect(pick()).toBe(pick());
});

test("alternates share the character and a translation", () => {
  const all = [
    e("교교", "校校", "x"), e("교장", "校長", "being principal; head"), e("학교장", "學校長", "the Principal"),
    e("교장하다", "校長하다", "principal"), e("원장", "院長", "principal"), e("교문", "校門", "school gate"), e("장교", "長校", "head"),
  ];
  const p = buildPuzzles(all)[0].find((p) => p.word === "교장")!;
  expect(p.alternates).toEqual(p.hanja === "校" ? ["학교장", "장교"] : ["학교장", "원장", "장교"]);
});

test("more than 6 alternates is too vague", () => {
  const rivals = ["가", "나", "다", "라", "마", "바", "사"].map((w) => e(w, "校舍", "principal", "고급"));
  const at = (n: number) => words([e("교사", "校舍", "principal"), ...rivals.slice(0, n)])[0];
  expect(at(6)).toEqual(["교사"]);
  expect(at(7)).toEqual([]);
});

test("a character with too many alternates gives way to the word's other one", () => {
  const rivals = ["가", "나", "다", "라", "마", "바", "사"].map((w) => e(w, "校", "principal", "고급"));
  expect(buildPuzzles([e("교장", "校長", "principal"), ...rivals])[0][0].hanja).toBe("長");
});

test("translations that contain the Korean sound are dropped from the prompt", () => {
  expect(buildPuzzles([e("한정식", "韓定食", "hanjeongsik; Korean table d'hote")])[0][0].gloss).toBe("Korean table d'hote");
  expect(words([e("남산", "南山", "Namsan Mountain")])[0]).toEqual([]);
});

test("grim or explicit words are kept out of the game", () => {
  expect(words([e("자살", "自殺", "suicide"), e("성기", "性器", "genitals")])[0]).toEqual([]);
});

test("singular and plural translations are the same answer", () => {
  const all = [e("장점", "長點", "strength; merit"), e("강점", "強點", "strengths"), e("약점", "弱點", "weaknesses")];
  const p = buildPuzzles(all)[0].find((p) => p.word === "강점")!;
  expect(p.hanja === "點" ? p.alternates : ["장점"]).toEqual(["장점"]);
  expect(buildPuzzles([e("규칙", "規則", "rule"), e("수칙", "守則", "rules")])[0].flatMap((q) => (q.hanja === "則" ? q.alternates : []))).not.toEqual([]);
});

test.each([
  ["백일", "百日", "baegil"],
  ["태권도", "跆拳道", "taekwondo"],
  ["경로석", "敬老席", "gyeongnoseok"],
  ["국악", "國樂", "gugak"],
  ["국민", "國民", "gungmin"],
  ["신라", "新羅", "Silla Kingdom"],
  ["전세금", "傳貰金", "jeonse deposits"],
])("the sound is recognized however it is romanized: %s", (word, origin, gloss) => {
  expect(words([e(word, origin, gloss)])[0]).toEqual([]);
  expect(buildPuzzles([e(word, origin, `${gloss}; plain English`)])[0][0].gloss).toBe("plain English");
});

test("krdict's stray marks are not shown", () => {
  expect(buildPuzzles([e("척도", "尺度", "* yardstick")])[0][0].gloss).toBe("yardstick");
});

test("a misleading first translation is replaced in the game", () => {
  expect(buildPuzzles([e("문장", "文章", "good writer")])[0][0].gloss).toBe("sentence");
});

test("one-syllable words are not alternates, as the game doesn't accept them", () => {
  const p = buildPuzzles([e("기념비", "紀念碑", "monument"), e("비", "碑", "monument"), e("비석", "碑石", "monument")])[0].find((p) => p.word === "기념비")!;
  expect(p.alternates).toEqual(p.hanja === "碑" ? ["비석"] : []);
});

test("的 is never the given character: the word gives another one", () => {
  const all = [e("일시적", "一時的", "momentary"), e("사교적", "社交的", "sociable"), e("소극적", "消極的", "passive"), e("시적", "詩的", "poetic")];
  const puzzles = buildPuzzles(all)[0];
  expect(puzzles.map((p) => p.word)).toEqual(["일시적", "사교적", "소극적", "시적"]);
  expect(puzzles.map((p) => p.hanja)).not.toContain("的");
});

test("a word is left out when 的 is its only usable character", () => {
  const rivals = ["가", "나", "다", "라", "마", "바", "사"].map((w) => e(w, "詩", "poetic", "고급"));
  expect(words([e("시적", "詩的", "poetic"), ...rivals])[0]).toEqual([]);
});
