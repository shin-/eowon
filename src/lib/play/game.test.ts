import { expect, test } from "vitest";
import { hintFor, judge, pickPuzzle, viewOf } from "./game";
import type { Puzzle } from "./puzzles";

const kind: Puzzle = { hanja: "親", word: "친절", origin: "親切", gloss: "kindness; hospitality", alternates: ["친절성"] };
const eco: Puzzle = { hanja: "親", word: "친환경", origin: "親環境", gloss: "being eco-friendly", alternates: [] };

test("hints reveal the length, then the character, then first consonants", () => {
  expect([1, 2, 3, 4].map((n) => hintFor(kind, n))).toEqual([null, ["", ""], ["친", ""], ["친", "ㅈ"]]);
  expect(hintFor(eco, 4)).toEqual(["친", "ㅎ", "ㄱ"]);
  expect(hintFor({ ...kind, hanja: "切" }, 3)).toEqual(["", "절"]);
});

test("the view has the reading used in the word, and not the answer", () => {
  const view = viewOf({ hanja: "女", word: "여자", origin: "女子", gloss: "woman", alternates: [] });
  expect(view).toMatchObject({ hanja: "女", reading: "여", prompt: "woman" });
  expect(Object.keys(view).sort()).toEqual(["hanja", "meaning", "prompt", "reading", "sounds"]);
  expect(view.meaning).not.toBe("");
});

test("the view lists every way the character can sound, whatever the answer uses", () => {
  const sounds = (hanja: string, word: string, origin: string) => viewOf({ hanja, word, origin, gloss: "x", alternates: [] }).sounds;
  expect(sounds("理", "이유", "理由")).toEqual(expect.arrayContaining(["이", "리"]));
  expect(sounds("理", "원리", "原理")).toEqual(expect.arrayContaining(["이", "리"]));
  expect(sounds("女", "여자", "女子")).toEqual(expect.arrayContaining(["여", "녀"]));
  expect(sounds("老", "노인", "老人")).toEqual(expect.arrayContaining(["노", "로"]));
  expect(sounds("率", "비율", "比率")).toEqual(expect.arrayContaining(["율", "률", "솔"]));
  expect(sounds("親", "친절", "親切")).toEqual(["친"]);
});

test("the word and its alternates win, on any attempt", () => {
  for (const guess of ["친절", "친절성", " 친절 ", "친절".normalize("NFD")]) {
    expect(judge(kind, 1, guess)).toMatchObject({ correct: true, hint: null, solution: { word: "친절" } });
  }
  expect(judge(kind, 4, "친절").correct).toBe(true);
});

test("a miss or a skip gives the next hint, and keeps the answer back until the last attempt", () => {
  expect(judge(kind, 1, "친구")).toEqual({ correct: false, hint: ["", ""], solution: null });
  expect(judge(kind, 3, null)).toEqual({ correct: false, hint: ["친", "ㅈ"], solution: null });
  expect(judge(kind, 4, null)).toMatchObject({ correct: false, hint: null, solution: { word: "친절", alternates: ["친절성"] } });
});

test("the solution explains every Hanja, each in its own color", () => {
  const { hanja } = judge(eco, 4, null).solution!;
  expect(hanja.map((h) => [h.char, h.reading, h.color])).toEqual([["親", "친", 0], ["環", "환", 1], ["境", "경", 2]]);
  expect(hanja.every((h) => h.meaning)).toBe(true);
});

test("the given Hanja has the first color wherever it is in the word, so the color never tells", () => {
  expect(judge({ ...kind, hanja: "切" }, 4, null).solution!.hanja.map((h) => h.color)).toEqual([1, 0]);
});

test("a repeated Hanja keeps its color", () => {
  const p: Puzzle = { hanja: "日", word: "매일매주", origin: "每日每週", gloss: "x", alternates: [] };
  expect(judge(p, 4, null).solution!.hanja.map((h) => h.color)).toEqual([1, 0, 1, 2]);
});

const list = ["가", "나", "다", "라", "마", "바"].map((word): Puzzle => ({ ...kind, word }));
const none = () => false;

test("each day gets its own puzzle, the same every time", () => {
  const days = ["2026-12-28", "2026-12-29", "2026-12-30"].map((d) => pickPuzzle(list, d, none)!.word);
  expect(new Set(days).size).toBe(3);
  expect(pickPuzzle(list, "2026-12-28", none)!.word).toBe(days[0]);
  expect(pickPuzzle(list, "2026-02-30", none)).toBeNull();
  expect(pickPuzzle([], "2026-12-28", none)).toBeNull();
});

test("a conflicting puzzle gives way to the first free one from half the list away", () => {
  const i = list.indexOf(pickPuzzle(list, "2026-12-28", none)!);
  expect(pickPuzzle(list, "2026-12-28", (p) => p === list[i])).toBe(list[(i + 3) % 6]);
  expect(pickPuzzle(list, "2026-12-28", (p) => p === list[i] || p === list[(i + 3) % 6])).toBe(list[(i + 4) % 6]);
  expect(pickPuzzle(list, "2026-12-28", () => true)).toBeNull();
});
