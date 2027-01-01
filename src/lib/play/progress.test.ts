// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applyReply, checkGuess, clearGame, GAME_KEY, isAhead, isFinished, isLocalHost, isOver, loadGame, openRound, playFlags, saveGame, type Game } from "./progress";
import type { PlayReply, PuzzleView, Solution } from "./types";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const DAY = "2026-12-28";
const puzzle: PuzzleView = { hanja: "親", reading: "친", meaning: "intimate", prompt: "kindness", sounds: ["친"] };
const solution: Solution = { word: "친절", gloss: "kindness", alternates: [], hanja: [{ char: "親", reading: "친", meaning: "", color: 0 }] };
const miss = (hint: PlayReply["hint"]): PlayReply => ({ correct: false, hint, solution: null });
const win: PlayReply = { correct: true, hint: null, solution };
const start = (): Game => openRound({ day: DAY, rounds: [] }, puzzle);

test("checkGuess trims and composes, and stops slips before they cost an attempt", () => {
  expect(checkGuess(" 친절 ", [], puzzle)).toEqual({ guess: "친절" });
  expect(checkGuess("친절".normalize("NFD"), [], puzzle)).toEqual({ guess: "친절" });
  for (const slip of ["", "  ", "친ㅈ", "abc", "친 절", "친".repeat(11)]) expect(checkGuess(slip, [], puzzle), slip).toHaveProperty("problem");
  expect(checkGuess("친구", ["친구", null], puzzle)).toHaveProperty("problem");
});

test("one syllable is never an answer", () => {
  expect(checkGuess("친", [], puzzle)).toEqual({ problem: "The answer has at least two syllables." });
});

test("a word without the character's syllable is stopped, whichever way it is read", () => {
  const reason: PuzzleView = { hanja: "理", reading: "이", meaning: "reason", prompt: "reason", sounds: ["이", "리"] };
  expect(checkGuess("이유", [], reason)).toEqual({ guess: "이유" });
  expect(checkGuess("원리", [], reason)).toEqual({ guess: "원리" });
  expect(checkGuess("원인", [], reason)).toEqual({ problem: "Your word needs 이, or another reading of 理." });
  expect(checkGuess("우정", [], puzzle)).toEqual({ problem: "Your word needs 친 in it." });
});

test("a game saved before readings were sent can still be played", () => {
  const old: PuzzleView = { hanja: "親", reading: "친", meaning: "intimate", prompt: "kindness" };
  saveGame(openRound({ day: DAY, rounds: [] }, old));
  expect(loadGame(DAY)).not.toBeNull();
  expect(checkGuess("우정", [], old)).toEqual({ guess: "우정" });
});

test("a miss and a skip each use an attempt and bring the hint", () => {
  let g = applyReply(start(), "친구", miss(["", ""]));
  g = applyReply(g, null, miss(["친", ""]));
  expect(g.rounds[0]).toMatchObject({ tries: ["친구", null], hint: ["친", ""], solved: false, solution: null });
  expect(isOver(g.rounds[0])).toBe(false);
});

test("a win ends the round, and nothing changes it afterwards", () => {
  const g = applyReply(start(), "친절", win);
  expect(g.rounds[0]).toMatchObject({ tries: ["친절"], solved: true, solution });
  expect(isOver(g.rounds[0])).toBe(true);
  expect(applyReply(g, "친구", miss(["", ""]))).toBe(g);
});

test("a loss ends the round unsolved", () => {
  const g = applyReply(start(), null, { correct: false, hint: null, solution });
  expect(g.rounds[0].solved).toBe(false);
  expect(isOver(g.rounds[0])).toBe(true);
});

test("the game is finished once both rounds are over", () => {
  const one = applyReply(start(), "친절", win);
  expect(isFinished(one)).toBe(false);
  const two = openRound(one, puzzle);
  expect(isFinished(two)).toBe(false);
  expect(isFinished(applyReply(two, "친절", win))).toBe(true);
});

test("isAhead compares progress in the same day's game", () => {
  const one = applyReply(start(), "친구", miss(["", ""]));
  expect(isAhead(one, start())).toBe(true);
  expect(isAhead(start(), one)).toBe(false);
  expect(isAhead(one, one)).toBe(false);
  expect(isAhead(openRound(applyReply(start(), "친절", win), puzzle), applyReply(start(), "친절", win))).toBe(true);
  expect(isAhead({ ...one, day: "2026-12-29" }, start())).toBe(false);
});

test("saves and loads, for the same day only", () => {
  const g = applyReply(start(), "친구", miss(["", ""]));
  saveGame(g);
  expect(loadGame(DAY)).toEqual(g);
  expect(loadGame("2026-12-29")).toBeNull();
});

test("corrupt or misshapen data loads as no game", () => {
  const ok = applyReply(start(), "친절", win);
  const bad: unknown[] = [
    "x", null, [], { day: DAY }, { day: DAY, rounds: [{}] }, { day: DAY, rounds: [] }, { ...ok, rounds: [ok.rounds[0], ok.rounds[0], ok.rounds[0]] },
    { day: DAY, rounds: [{ ...ok.rounds[0], tries: [5] }] }, { day: DAY, rounds: [{ ...ok.rounds[0], puzzle: { ...puzzle, sounds: "친" } }] }, { day: DAY, rounds: [{ ...ok.rounds[0], solution: { word: "친절" } }] },
    { day: DAY, rounds: [{ ...ok.rounds[0], hint: "친" }] }, { day: DAY, rounds: [{ ...ok.rounds[0], puzzle: { hanja: "親" } }] },
    { day: DAY, rounds: [{ ...ok.rounds[0], solution: { ...solution, hanja: [{ char: "親" }] } }] },
  ];
  for (const b of bad) {
    localStorage.setItem(GAME_KEY, JSON.stringify(b));
    expect(loadGame(DAY), JSON.stringify(b)).toBeNull();
  }
  localStorage.setItem(GAME_KEY, "{nope");
  expect(loadGame(DAY)).toBeNull();
});

test("storage that throws is ignored", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
  expect(() => saveGame(start())).not.toThrow();
  expect(loadGame(DAY)).toBeNull();
});

test("a tab still on an older day never overwrites today's game", () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 9) });
  try {
    const now = { ...start(), day: "2026-12-29" };
    saveGame(now);
    saveGame(start()); // yesterday's tab
    expect(loadGame("2026-12-29")).toEqual(now);
    // A game saved while the clock was wrong doesn't block today's.
    saveGame({ ...start(), day: "2027-05-01" });
    saveGame(now);
    expect(loadGame("2026-12-29")).toEqual(now);
  } finally {
    vi.useRealTimers();
  }
});

test("a round with no attempts left and no result can't be continued, so it isn't loaded", () => {
  saveGame({ day: DAY, rounds: [{ ...start().rounds[0], tries: [null, null, null, null] }] });
  expect(loadGame(DAY)).toBeNull();
});

test("clearGame forgets the saved game and nothing else", () => {
  localStorage.setItem("other", "kept");
  saveGame(start());
  clearGame();
  expect(loadGame(DAY)).toBeNull();
  expect(localStorage.getItem("other")).toBe("kept");
});

test("only this computer's own addresses count as local", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) expect(isLocalHost(host), host).toBe(true);
  for (const host of ["eowon.joffrey.eu", "localhost.example.com", "192.168.1.5", ""]) expect(isLocalHost(host), host).toBe(false);
});

test("the character's syllable counts when a compound adds ㅅ under it", () => {
  const car: PuzzleView = { hanja: "車", reading: "차", meaning: "car", prompt: "road", sounds: ["차", "거"] };
  expect(checkGuess("찻길", [], car)).toEqual({ guess: "찻길" });
  expect(checkGuess("창문", [], car)).toHaveProperty("problem");
});

test("playFlags: whether the game had an answer yet, and whether round 1 took one try", () => {
  const miss1 = miss(null);
  const lost: PlayReply = { correct: false, hint: null, solution };
  const skips = applyReply(applyReply(start(), null, miss1), null, miss1);
  const solved = applyReply(start(), "친절", win);
  const flags = (answered: boolean, firstTry: boolean) => ({ answered, firstTry });
  expect(playFlags(start())).toEqual(flags(false, false));
  expect(playFlags(skips)).toEqual(flags(false, false));
  expect(playFlags(applyReply(start(), "친구", miss1))).toEqual(flags(true, false));
  expect(playFlags(openRound(solved, puzzle))).toEqual(flags(true, true));
  expect(playFlags(openRound(applyReply(applyReply(start(), null, miss1), "친절", win), puzzle))).toEqual(flags(true, false));
  expect(playFlags(openRound(applyReply(applyReply(skips, null, miss1), null, lost), puzzle))).toEqual(flags(false, false));
});
