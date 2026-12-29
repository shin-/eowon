import { initialForm } from "../breakdown/align";
import { indexForDay } from "../daily/pick";
import { cleanMeaning } from "../daily/select";
import { lookupHanja } from "../hanja/data";
import type { Puzzle } from "./puzzles";
import { ATTEMPTS, type Hint, type PlayReply, type PuzzleView, type Solution } from "./types";

const CONSONANTS = Array.from("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ");
const firstConsonant = (syllable: string) => CONSONANTS[Math.floor((syllable.charCodeAt(0) - 0xac00) / 588)];

const meaningOf = (hanja: string) => cleanMeaning(lookupHanja(hanja)?.en) ?? "";

/** The syllable each Hanja stands for: puzzle words have exactly one per Hanja. */
const position = (p: Puzzle) => Array.from(p.origin).indexOf(p.hanja);

/** The day's puzzle. One that conflicts gives way to the first free one counting from half the list away. */
export function pickPuzzle(list: Puzzle[], day: string, conflicts: (p: Puzzle) => boolean): Puzzle | null {
  const i = indexForDay(list.length, day);
  if (i === null) return null;
  if (!conflicts(list[i])) return list[i];
  const half = i + Math.floor(list.length / 2);
  for (let k = 0; k < list.length; k++) {
    const p = list[(half + k) % list.length];
    if (!conflicts(p)) return p;
  }
  return null;
}

/** What the player sees at the start. Never add the word or its alternates here. */
export function viewOf(p: Puzzle): PuzzleView {
  const reading = Array.from(p.word)[position(p)];
  const readings = [reading, ...(lookupHanja(p.hanja)?.ko ?? [])];
  const sounds = [...new Set(readings.flatMap((r) => [r, initialForm(r) ?? r]))];
  return { hanja: p.hanja, reading, meaning: meaningOf(p.hanja), prompt: p.gloss, sounds };
}

/** The hint shown on an attempt: none, then the length, the Hanja's place, and the other first consonants. */
export function hintFor(p: Puzzle, attempt: number): Hint {
  if (attempt < 2) return null;
  return Array.from(p.word, (syllable, i) => {
    if (i === position(p)) return attempt >= 3 ? syllable : "";
    return attempt >= 4 ? firstConsonant(syllable) : "";
  });
}

function solutionOf(p: Puzzle): Solution {
  const chars = Array.from(p.origin);
  const distinct = [...new Set([p.hanja, ...chars])]; // the given Hanja first: it has that color in play too
  const syllables = Array.from(p.word);
  return {
    word: p.word,
    gloss: p.gloss,
    alternates: p.alternates,
    hanja: chars.map((char, i) => ({ char, reading: syllables[i], meaning: meaningOf(char), color: distinct.indexOf(char) })),
  };
}

/** The result of a guess, or of a skip (null). The answer is included only when the round is over. */
export function judge(p: Puzzle, attempt: number, guess: string | null): PlayReply {
  const word = guess?.normalize("NFC").trim();
  const correct = word !== undefined && (word === p.word || p.alternates.includes(word));
  const over = correct || attempt >= ATTEMPTS;
  return { correct, hint: over ? null : hintFor(p, attempt + 1), solution: over ? solutionOf(p) : null };
}
