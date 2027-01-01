import type { MetricEvent } from "./events";
import type { RawDay } from "./report";

/** The subset of node-redis the metrics store uses; tests pass an in-memory fake. */
export interface RedisLike {
  zIncrBy(key: string, by: number, member: string): Promise<unknown>;
  hIncrBy(key: string, field: string, by: number): Promise<unknown>;
  zRangeWithScores(key: string, start: number, stop: number): Promise<{ value: string; score: number }[]>;
  hGetAll(key: string): Promise<Record<string, string>>;
}

const key = (day: string, part: keyof RawDay) => `eowon:m:${day}:${part}`;

export function recordEvent(client: RedisLike, day: string, e: MetricEvent): Promise<unknown> {
  switch (e.type) {
    case "search":
    case "notfound":
      return client.zIncrBy(key(day, e.type), 1, e.word);
    case "error":
      return client.hIncrBy(key(day, "error"), e.kind, 1);
    case "cache":
      return client.hIncrBy(key(day, "cache"), `${e.kind}:${e.hit ? "hit" : "miss"}`, 1);
    case "game":
      return client.hIncrBy(key(e.day, "game"), e.field, 1);
  }
}

const numbers = (rec: Record<string, string>) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, Number(v) || 0]));
const scores = (rows: { value: string; score: number }[]) => Object.fromEntries(rows.map((r) => [r.value, r.score]));

/** Reads each day's raw counts; merging into a report is `summarize`'s job. */
export function readDays(client: RedisLike, days: string[]): Promise<RawDay[]> {
  return Promise.all(
    days.map(async (day) => {
      const [search, notfound, error, cache, game] = await Promise.all([
        client.zRangeWithScores(key(day, "search"), 0, -1),
        client.zRangeWithScores(key(day, "notfound"), 0, -1),
        client.hGetAll(key(day, "error")),
        client.hGetAll(key(day, "cache")),
        client.hGetAll(key(day, "game")),
      ]);
      return { search: scores(search), notfound: scores(notfound), error: numbers(error), cache: numbers(cache), game: numbers(game) };
    }),
  );
}
