import play from "../../../data/play.json";
import { getDaily } from "../daily/data";
import { pickPuzzle } from "./game";
import type { Puzzle } from "./puzzles";

const rounds = play.rounds as Puzzle[][];

/** The puzzle for a date and round (1 or 2); null if either is invalid. */
export function puzzleFor(day: string, round: number): Puzzle | null {
  const list = rounds[round - 1];
  const daily = getDaily(day);
  if (!list || !daily) return null;
  // Nothing on the home page may give the answer away, and the two rounds use different Hanja.
  const shown = new Set(daily.words.map((w) => w.word));
  const taken = new Set([daily.hanja]);
  if (round > 1) taken.add(puzzleFor(day, 1)?.hanja ?? "");
  return pickPuzzle(list, day, (p) => taken.has(p.hanja) || shown.has(p.word));
}
