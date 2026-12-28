// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applyReply, checkGuess, clearGame, GAME_KEY, isAhead, isFinished, isLocalHost, isOver, loadGame, openRound, saveGame, type Game } from "./progress";
import type { PlayReply, PuzzleView, Solution } from "./types";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const DAY = "2026-12-28";
const puzzle: PuzzleView = { hanja: "親", reading: "친", meaning: "intimate", prompt: "kindness" };
const solution: Solution = { word: "친절", gloss: "kindness", alternates: [], hanja: [{ char: "親", reading: "친", meaning: "", color: 0 }] };
const miss = (hint: PlayReply["hint"]): PlayReply => ({ correct: false, hint, solution: null });
const win: PlayReply = { correct: true, hint: null, solution };
const start = (): Game => openRound({ day: DAY, rounds: [] }, puzzle);

test("checkGuess trims and composes, and stops slips before they cost an attempt", () => {
  expect(checkGuess(" 친절 ", [])).toEqual({ guess: "친절" });
  expect(checkGuess("친절".normalize("NFD"), [])).toEqual({ guess: "친절" });
  for (const slip of ["", "  ", "친ㅈ", "abc", "친 절", "가".repeat(11)]) expect(checkGuess(slip, []), slip).toHaveProperty("problem");
  expect(checkGuess("친구", ["친구", null])).toHaveProperty("problem");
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
    { day: DAY, rounds: [{ ...ok.rounds[0], tries: [5] }] }, { day: DAY, rounds: [{ ...ok.rounds[0], solution: { word: "친절" } }] },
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
