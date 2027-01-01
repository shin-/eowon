/** Shapes shared by the game's API and its page. No imports, so the page can use it without server code or data. */

export const ROUNDS = 2;
export const ATTEMPTS = 4;

/**
 * What the player sees at the start. `reading` is how the Hanja sounds in this word (女 is 여 in 여자), `sounds` every
 * way it can sound in any word (여, 녀). Games saved before `sounds` existed don't have it.
 */
export type PuzzleView = { hanja: string; reading: string; meaning: string; prompt: string; sounds?: string[] };

/** One string per syllable of the word, "" while it is still hidden. Null before the first hint. */
export type Hint = string[] | null;

export type Solution = {
  word: string;
  gloss: string;
  alternates: string[];
  /** `color` is a palette index. */
  hanja: { char: string; reading: string; meaning: string; color: number }[];
};

/** `hanja` and `prompt` say which puzzle the player sees, in case the list changed since. A null guess is a skip. */
export type PlayRequest = {
  day: string; round: number; attempt: number; hanja: string; prompt: string; guess: string | null;
  /** For the metrics, as the server remembers nothing: whether this game already had an answer before this attempt. */
  answered?: boolean;
  /** Also for the metrics: whether round 1 was solved on the first attempt. */
  firstTry?: boolean;
};

/** `hint` is for the next attempt; `solution` comes only when the round is over. */
export type PlayReply = { correct: boolean; hint: Hint; solution: Solution | null };
