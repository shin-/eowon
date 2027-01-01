import { dayKey } from "../day";
import { ATTEMPTS, ROUNDS, type Hint, type PlayReply, type PuzzleView, type Solution } from "./types";

/** `tries` holds each attempt used so far: the guess, or null for a skip. */
export type RoundState = { puzzle: PuzzleView; tries: (string | null)[]; hint: Hint; solved: boolean; solution: Solution | null };
/** One day's game. A round is added when it is opened. */
export type Game = { day: string; rounds: RoundState[] };

export const GAME_KEY = "eowon:play";

export function openRound(game: Game, puzzle: PuzzleView): Game {
  return { ...game, rounds: [...game.rounds, { puzzle, tries: [], hint: null, solved: false, solution: null }] };
}

export const isOver = (round: RoundState): boolean => round.solution !== null;
export const isFinished = (game: Game): boolean => game.rounds.length === ROUNDS && game.rounds.every(isOver);

/** Whether `word` contains `syllable`, also with the ㅅ some compounds add under an open one (차 in 찻길). */
function hasSyllable(word: string, syllable: string): boolean {
  const open = (syllable.charCodeAt(0) - 0xac00) % 28 === 0;
  return word.includes(syllable) || (open && word.includes(String.fromCharCode(syllable.charCodeAt(0) + 19)));
}

/** Cleans up a typed answer, or says what's wrong with it. Problems never cost an attempt. */
export function checkGuess(input: string, tries: (string | null)[], puzzle: PuzzleView): { guess: string } | { problem: string } {
  const guess = input.normalize("NFC").trim();
  if (!guess) return { problem: "Type a word, or skip to the next hint." };
  if (!/^[가-힣]+$/.test(guess)) return { problem: "Write the word in Hangul, with complete syllables and no spaces." };
  if (guess.length < 2) return { problem: "The answer has at least two syllables." };
  const { hanja, reading, sounds } = puzzle;
  if (sounds && !sounds.some((s) => hasSyllable(guess, s))) {
    return { problem: sounds.length > 1 ? `Your word needs ${reading}, or another reading of ${hanja}.` : `Your word needs ${reading} in it.` };
  }
  if (guess.length > 10) return { problem: "That's too long." };
  if (tries.includes(guess)) return { problem: `You already tried ${guess}.` };
  return { guess };
}

/** Records an attempt in the latest round. A round that is over never changes. */
export function applyReply(game: Game, guess: string | null, reply: PlayReply): Game {
  const round = game.rounds.at(-1);
  if (!round || isOver(round)) return game;
  const next = { ...round, tries: [...round.tries, guess], hint: reply.hint, solved: reply.correct, solution: reply.solution };
  return { ...game, rounds: [...game.rounds.slice(0, -1), next] };
}

/** What the server can't know about the game, sent with each attempt for the metrics. See `PlayRequest`. */
export function playFlags(game: Game): { answered: boolean; firstTry: boolean } {
  const first = game.rounds.at(0);
  return {
    answered: game.rounds.some((r) => r.tries.some((t) => t !== null)),
    firstTry: first !== undefined && first.solved && first.tries.length === 1,
  };
}

/** Whether `a` is further into the same day's game than `b`, as when another tab has played on. */
export function isAhead(a: Game, b: Game): boolean {
  if (a.day !== b.day) return false;
  if (a.rounds.length !== b.rounds.length) return a.rounds.length > b.rounds.length;
  return (a.rounds.at(-1)?.tries.length ?? 0) > (b.rounds.at(-1)?.tries.length ?? 0);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown, ...keys: string[]) => isObj(v) && keys.every((k) => typeof v[k] === "string");
const all = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok);
const isText = (v: unknown) => typeof v === "string";

const isSolution = (v: unknown) =>
  isObj(v) && strings(v, "word", "gloss") && all(v.alternates, isText) &&
  all(v.hanja, (h) => isObj(h) && strings(h, "char", "reading", "meaning") && typeof h.color === "number");

const isSounds = (v: unknown) => v === undefined || all(v, isText);

const isRound = (v: unknown) =>
  isObj(v) && strings(v.puzzle, "hanja", "reading", "meaning", "prompt") && isSounds((v.puzzle as Obj).sounds) &&
  all(v.tries, (t) => t === null || isText(t)) && (v.tries as unknown[]).length <= (v.solution === null ? ATTEMPTS - 1 : ATTEMPTS) &&
  (v.hint === null || all(v.hint, isText)) && typeof v.solved === "boolean" && (v.solution === null || isSolution(v.solution));

/** The saved game for `day`; null if there is none, it's from another day, or it can't be read. */
export function loadGame(day: string): Game | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GAME_KEY) ?? "null");
    if (!isObj(v) || v.day !== day || !all(v.rounds, isRound)) return null;
    const count = (v.rounds as unknown[]).length;
    return count >= 1 && count <= ROUNDS ? (v as Game) : null;
  } catch {
    return null;
  }
}

/** Saves the game, unless it's from another day and would replace today's: a tab can stay open past midnight. */
export function saveGame(game: Game): void {
  const today = dayKey(new Date());
  if (game.day !== today && loadGame(today)) return;
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(game));
  } catch {
    // Storage full or unavailable (e.g. private mode): the game still works, but isn't remembered.
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Unavailable storage holds no game.
  }
}

/** Whether the page is served from this computer, where the game can be reset for testing. */
export const isLocalHost = (hostname: string): boolean => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
