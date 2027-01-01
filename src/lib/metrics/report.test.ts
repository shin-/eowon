import { expect, test } from "vitest";
import { summarize, type RawDay } from "./report";

const day = (o: Partial<RawDay>): RawDay => ({ search: {}, notfound: {}, error: {}, cache: {}, game: {}, ...o });

test("sums words across days and ranks by count", () => {
  const r = summarize([day({ search: { 발전: 2, 인도: 4 } }), day({ search: { 발전: 3 } })]);
  expect(r.topSearches).toEqual([
    { word: "발전", count: 5 },
    { word: "인도", count: 4 },
  ]);
  expect(r.searches).toBe(9);
});

test("ties order by word, and rankings are cut to topN", () => {
  const search = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`w${String(i).padStart(2, "0")}`, 1]));
  const r = summarize([day({ search })]);
  expect(r.topSearches).toHaveLength(50);
  expect(r.topSearches[0]).toEqual({ word: "w00", count: 1 });
  expect(r.searches).toBe(60);
  expect(summarize([day({ search })], 3).topSearches.map((x) => x.word)).toEqual(["w00", "w01", "w02"]);
});

test("not found, errors and cache are summed; unknown fields ignored", () => {
  const r = summarize([
    day({ notfound: { 없는말: 1 }, error: { limit: "2" as unknown as number, bogus: 5 }, cache: { "word:hit": 3, "word:miss": 1 } }),
    day({ notfound: { 없는말: 2 }, error: { network: 1 }, cache: { "word:hit": 1, "related:miss": 4, junk: 9 } }),
  ]);
  expect(r.notFound).toBe(3);
  expect(r.topNotFound).toEqual([{ word: "없는말", count: 3 }]);
  expect(r.errors).toEqual({ limit: 2, key: 0, network: 1, parse: 0, config: 0, other: 0 });
  expect(r.errorTotal).toBe(3);
  expect(r.cache).toEqual({ word: { hit: 4, miss: 1 }, related: { hit: 0, miss: 4 } });
});

test("no days -> zeros", () => {
  const r = summarize([]);
  expect(r).toMatchObject({ searches: 0, notFound: 0, topSearches: [], topNotFound: [], errorTotal: 0 });
  expect(r.cache.word).toEqual({ hit: 0, miss: 0 });
});

test("game counts are added up across days before rates and averages", () => {
  const { game } = summarize([
    day({ game: { plays: 3, perfect: 1, "r1:1": 1, "r1:lost": 1 } }),
    day({ game: { plays: 2, "r1:4": 2, "r2:lost": 1, junk: 9 } }),
  ]);
  expect(game).toEqual({
    plays: 5,
    perfect: 1,
    rounds: [
      { solvedOn: [1, 0, 0, 2], lost: 1, successRate: 0.75, averageGuesses: 3 },
      { solvedOn: [0, 0, 0, 0], lost: 1, successRate: 0, averageGuesses: null },
    ],
  });
});

test("no games -> no rate or average", () => {
  expect(summarize([]).game.rounds[0]).toEqual({ solvedOn: [0, 0, 0, 0], lost: 0, successRate: null, averageGuesses: null });
});
