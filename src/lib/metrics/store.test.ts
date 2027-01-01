import { expect, test } from "vitest";
import { fakeRedis } from "./fake-redis";
import { summarize } from "./report";
import { readDays, recordEvent } from "./store";

test("events go to the documented keys", async () => {
  const r = fakeRedis();
  await recordEvent(r, "2026-12-17", { type: "search", word: "발전" });
  await recordEvent(r, "2026-12-17", { type: "notfound", word: "없는말" });
  await recordEvent(r, "2026-12-17", { type: "error", kind: "limit" });
  await recordEvent(r, "2026-12-17", { type: "cache", kind: "related", hit: false });
  await recordEvent(r, "2026-12-17", { type: "cache", kind: "word", hit: true });
  expect(Object.fromEntries([...r.data].map(([k, v]) => [k, Object.fromEntries(v)]))).toEqual({
    "eowon:m:2026-12-17:search": { 발전: 1 },
    "eowon:m:2026-12-17:notfound": { 없는말: 1 },
    "eowon:m:2026-12-17:error": { limit: 1 },
    "eowon:m:2026-12-17:cache": { "related:miss": 1, "word:hit": 1 },
  });
});

test("readDays round-trips into a report across days", async () => {
  const r = fakeRedis();
  await recordEvent(r, "2026-12-16", { type: "search", word: "발전" });
  await recordEvent(r, "2026-12-17", { type: "search", word: "발전" });
  await recordEvent(r, "2026-12-17", { type: "search", word: "인도" });
  await recordEvent(r, "2026-12-17", { type: "error", kind: "network" });
  await recordEvent(r, "2026-12-17", { type: "cache", kind: "word", hit: true });
  const days = await readDays(r, ["2026-12-15", "2026-12-16", "2026-12-17"]);
  expect(days).toHaveLength(3);
  const report = summarize(days);
  expect(report.topSearches).toEqual([
    { word: "발전", count: 2 },
    { word: "인도", count: 1 },
  ]);
  expect(report.errors.network).toBe(1);
  expect(report.cache.word).toEqual({ hit: 1, miss: 0 });
});

test("game events go under the player's day, not the server's", async () => {
  const r = fakeRedis();
  await recordEvent(r, "2026-12-31", { type: "game", day: "2026-12-30", field: "plays" });
  expect([...r.data.keys()]).toEqual(["eowon:m:2026-12-30:game"]);
  expect((await readDays(r, ["2026-12-30"]))[0].game).toEqual({ plays: 1 });
});
