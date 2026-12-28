import { expect, test } from "vitest";
import play from "../../../data/play.json";
import { alignWord } from "../breakdown/align";
import { MAX_ALTERNATES, type Puzzle } from "./puzzles";

const rounds = play.rounds as Puzzle[][];

test("two rounds of unique puzzles, each more than a year long", () => {
  expect(rounds).toHaveLength(2);
  for (const r of rounds) {
    expect(r.length).toBeGreaterThan(365);
    expect(new Set(r.map((p) => `${p.word} ${p.origin}`)).size).toBe(r.length);
  }
});

test("every puzzle is playable", () => {
  for (const p of rounds.flat()) {
    const ok =
      p.gloss !== "" && p.origin.split(p.hanja).length === 2 && alignWord(p.word, p.origin).aligned &&
      p.alternates.length <= MAX_ALTERNATES && !p.alternates.includes(p.word);
    expect(ok, p.word).toBe(true);
  }
});
