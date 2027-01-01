import { expect, test } from "vitest";
import { KrdictError } from "../krdict/types";
import type { WordResult } from "../service";
import type { PlayReply, Solution } from "../play/types";
import { errorKind, gameEvents, searchEvents } from "./events";

test("errorKind maps krdict codes and unknown errors", () => {
  expect(errorKind(new KrdictError("010"))).toBe("limit");
  expect(errorKind(new KrdictError("020"))).toBe("key");
  expect(errorKind(new KrdictError("021"))).toBe("key");
  expect(errorKind(new KrdictError("network"))).toBe("network");
  expect(errorKind(new KrdictError("parse"))).toBe("parse");
  expect(errorKind(new KrdictError("config"))).toBe("config");
  expect(errorKind(new KrdictError("999"))).toBe("other");
  expect(errorKind(new Error("boom"))).toBe("other");
  expect(errorKind("weird")).toBe("other");
});

const ok: WordResult = { status: "ok", cards: [] };
const notFound: WordResult = { status: "not-found" };
const failed: WordResult = { status: "error", message: "x", error: new KrdictError("010") };

test("searchEvents maps outcomes", () => {
  expect(searchEvents(ok, "발전", undefined)).toEqual([{ type: "search", word: "발전" }]);
  expect(searchEvents(notFound, "없는말", undefined)).toEqual([{ type: "notfound", word: "없는말" }]);
  expect(searchEvents(failed, "발전", undefined)).toEqual([{ type: "error", kind: "limit" }]);
});

test("searches from the metrics page are not counted, but their errors are", () => {
  expect(searchEvents(ok, "발전", "metrics")).toEqual([]);
  expect(searchEvents(notFound, "없는말", "metrics")).toEqual([]);
  expect(searchEvents(failed, "발전", "metrics")).toEqual([{ type: "error", kind: "limit" }]);
});

test("queries longer than 50 code points are not stored as words", () => {
  expect(searchEvents(ok, "가".repeat(51), undefined)).toEqual([]);
  expect(searchEvents(notFound, "가".repeat(50), undefined)).toHaveLength(1);
  expect(searchEvents(ok, "", undefined)).toEqual([]);
});

const turn = { day: "2026-12-31", round: 1, attempt: 1, guess: "친절" as string | null, answered: false, firstTry: false };
const win: PlayReply = { correct: true, hint: null, solution: {} as Solution };
const loss: PlayReply = { ...win, correct: false };
const miss: PlayReply = { correct: false, hint: null, solution: null };
const fields = (...args: Parameters<typeof gameEvents>) => gameEvents(...args).map((e) => e.type === "game" && e.field);

test("a play counts at the first answer, not at a skip or a later answer", () => {
  expect(gameEvents(turn, miss)).toEqual([{ type: "game", day: "2026-12-31", field: "plays" }]);
  expect(fields({ ...turn, guess: null }, miss)).toEqual([]);
  expect(fields({ ...turn, attempt: 2, answered: true }, miss)).toEqual([]);
  expect(fields({ ...turn, round: 2 }, miss)).toEqual(["plays"]); // round 1 was skipped through
});

test("a finished round counts by the attempt it was solved on, or as lost", () => {
  expect(fields({ ...turn, attempt: 3, answered: true }, win)).toEqual(["r1:3"]);
  expect(fields({ ...turn, round: 2, attempt: 4, answered: true }, loss)).toEqual(["r2:lost"]);
  expect(fields({ ...turn, attempt: 4, guess: null }, loss)).toEqual(["r1:lost"]);
});

test("a perfect game is both rounds on the first attempt", () => {
  const last = { ...turn, round: 2, answered: true, firstTry: true };
  expect(fields(last, win)).toEqual(["r2:1", "perfect"]);
  expect(fields({ ...last, firstTry: false }, win)).toEqual(["r2:1"]);
  expect(fields({ ...last, attempt: 2 }, win)).toEqual(["r2:2"]);
  expect(fields({ ...turn, firstTry: true }, win)).toEqual(["plays", "r1:1"]);
});

test("a page from before the flags existed counts rounds only", () => {
  expect(fields({ day: turn.day, round: 2, attempt: 1, guess: "친절" }, win)).toEqual(["r2:1"]);
});
