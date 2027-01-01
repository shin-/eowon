import { KrdictError } from "../krdict/types";
import { ROUNDS, type PlayReply, type PlayRequest } from "../play/types";
import type { WordResult } from "../service";

export type ErrorKind = "limit" | "key" | "network" | "parse" | "config" | "other";
export type CacheKind = "word" | "related";
export type MetricEvent =
  | { type: "search"; word: string }
  | { type: "notfound"; word: string }
  | { type: "error"; kind: ErrorKind }
  | { type: "cache"; kind: CacheKind; hit: boolean }
  /** Counted under the player's day, which decides their words, not the server's. */
  | { type: "game"; day: string; field: string };

export const ERROR_KINDS: readonly ErrorKind[] = ["limit", "key", "network", "parse", "config", "other"];
export const CACHE_KINDS: readonly CacheKind[] = ["word", "related"];

/** Longest query stored as a ranking word; anything longer is junk, not a word. */
const MAX_WORD_LENGTH = 50;

export function errorKind(err: unknown): ErrorKind {
  if (!(err instanceof KrdictError)) return "other";
  if (err.code === "010") return "limit";
  if (err.code === "020" || err.code === "021") return "key";
  if (err.code === "network" || err.code === "parse" || err.code === "config") return err.code;
  return "other";
}

/**
 * Events for one search. Searches opened from the metrics page (src=metrics) don't count as
 * interest in a word, but their errors still count.
 */
export function searchEvents(result: WordResult, q: string, src: string | undefined): MetricEvent[] {
  if (result.status === "error") return [{ type: "error", kind: errorKind(result.error) }];
  const length = Array.from(q).length;
  if (src === "metrics" || length === 0 || length > MAX_WORD_LENGTH) return [];
  return [{ type: result.status === "ok" ? "search" : "notfound", word: q }];
}

/** Events for one judged attempt of the daily game. Pages from before the flags existed only count rounds. */
export function gameEvents(
  turn: Pick<PlayRequest, "day" | "round" | "attempt" | "guess" | "answered" | "firstTry">,
  reply: PlayReply,
): MetricEvent[] {
  const fields: string[] = [];
  if (turn.guess !== null && turn.answered === false) fields.push("plays");
  if (reply.solution) fields.push(`r${turn.round}:${reply.correct ? turn.attempt : "lost"}`);
  if (turn.round === ROUNDS && turn.attempt === 1 && reply.correct && turn.firstTry) fields.push("perfect");
  return fields.map((field) => ({ type: "game", day: turn.day, field }));
}
