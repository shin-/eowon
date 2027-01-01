// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { dayKey } from "@/lib/day";
import { applyReply, GAME_KEY, loadGame, openRound, saveGame, type Game } from "@/lib/play/progress";
import type { PlayReply, PuzzleView, Solution } from "@/lib/play/types";
import { PlayGame } from "./PlayGame";

const view = (prompt: string): PuzzleView => ({ hanja: "親", reading: "친", meaning: "intimate", prompt, sounds: ["친"] });
const solution: Solution = { word: "친절", gloss: "kindness", alternates: [], hanja: [{ char: "親", reading: "친", meaning: "", color: 0 }] };
const win: PlayReply = { correct: true, hint: null, solution };
const TODAY = dayKey(new Date());
const OLD = "2020-01-01";
const oldGame: Game = openRound({ day: OLD, rounds: [] }, view("old word"));

let root: Root;
let posts: { day: string }[];
const text = () => document.body.textContent ?? "";
const skip = () => act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent === "Skip")!.click());

/** Opens the page on the old game, as if the tab had been left open since. */
async function openOldGame() {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2020, 0, 1, 12) });
  saveGame(oldGame);
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(createElement(PlayGame)));
  vi.useRealTimers();
  expect(text()).toContain("old word");
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  posts = [];
  // The server: refuses old days, and answers a skip of today's game with a miss.
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return Response.json(view("new word"));
    const body = JSON.parse(String(init.body));
    posts.push(body);
    return body.day === OLD ? Response.json({}, { status: 422 }) : Response.json({ correct: false, hint: ["", ""], solution: null });
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("a refused old game gives way to today's, and a double click on Skip costs nothing in it", async () => {
  await openOldGame();
  await skip();
  expect(text()).toContain("new word");
  expect(text()).toContain("That game was from another day. Here are today's words.");
  await skip();
  expect(posts.map((p) => p.day)).toEqual([OLD]);
  expect(loadGame(TODAY)!.rounds[0].tries).toEqual([]);
});

test("a refused old game says why today's finished game appears", async () => {
  await openOldGame();
  const one = applyReply(openRound({ day: TODAY, rounds: [] }, view("a")), "친절", win);
  localStorage.setItem(GAME_KEY, JSON.stringify(applyReply(openRound(one, view("b")), "친절", win)));
  await skip();
  expect(text()).toContain("That game was from another day. You've already played today's.");
});

test("a double click on Skip costs nothing when the word has changed either", async () => {
  saveGame(openRound({ day: TODAY, rounds: [] }, view("replaced word")));
  const answer = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const res = await answer(url, init);
    return init?.method === "POST" && posts.length === 1 ? Response.json({}, { status: 409 }) : res;
  });
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(createElement(PlayGame)));
  await skip();
  expect(text()).toContain("new word");
  await skip();
  expect(posts).toHaveLength(1);
});
