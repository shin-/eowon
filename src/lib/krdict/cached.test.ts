import { expect, test } from "vitest";
import { createCachedDictionary } from "./cached";
import { KrdictError, type Dictionary } from "./types";

function counting(fail = false) {
  const calls = { lookup: 0, related: 0 };
  const dict: Dictionary = {
    async lookupWord(word) {
      calls.lookup++;
      if (fail) throw new KrdictError("010");
      return [{ id: word, word, supNo: 0, origin: null, pos: "", glosses: [] }];
    },
    async wordsWithHanja(_hanja, _sound, page) {
      calls.related++;
      return { entries: [], hasMore: page < 2 };
    },
  };
  return { dict, calls };
}

test("repeat lookups within TTL hit the cache", async () => {
  const { dict, calls } = counting();
  const c = createCachedDictionary(dict, { ttlMs: 1000, maxEntries: 10, now: () => 0 });
  await c.lookupWord("학교");
  await c.lookupWord("학교");
  expect(calls.lookup).toBe(1);
});

test("related pages are cached per hanja and page", async () => {
  const { dict, calls } = counting();
  const c = createCachedDictionary(dict, { ttlMs: 1000, maxEntries: 10, now: () => 0 });
  await c.wordsWithHanja("發", "발", 1);
  await c.wordsWithHanja("發", "발", 1);
  await c.wordsWithHanja("發", "발", 2);
  expect(calls.related).toBe(2);
});

test("entries expire after TTL", async () => {
  const { dict, calls } = counting();
  let t = 0;
  const c = createCachedDictionary(dict, { ttlMs: 1000, maxEntries: 10, now: () => t });
  await c.lookupWord("학교");
  t = 1001;
  await c.lookupWord("학교");
  expect(calls.lookup).toBe(2);
});

test("errors are not cached and keep their KrdictError code", async () => {
  const { dict, calls } = counting(true);
  const c = createCachedDictionary(dict, { ttlMs: 1000, maxEntries: 10, now: () => 0 });
  await expect(c.lookupWord("학교")).rejects.toMatchObject({ code: "010" });
  await expect(c.lookupWord("학교")).rejects.toBeInstanceOf(KrdictError);
  expect(calls.lookup).toBe(2);
});

test("oldest entry is evicted past maxEntries", async () => {
  const { dict, calls } = counting();
  const c = createCachedDictionary(dict, { ttlMs: 1000, maxEntries: 2, now: () => 0 });
  await c.lookupWord("a");
  await c.lookupWord("b");
  await c.lookupWord("c");
  await c.lookupWord("a");
  expect(calls.lookup).toBe(4);
});

test("onLookup reports hits and misses per kind, including expired entries and failed loads", async () => {
  let t = 0;
  const seen: string[] = [];
  const onLookup = (kind: string, hit: boolean) => seen.push(`${kind}:${hit ? "hit" : "miss"}`);
  const c = createCachedDictionary(counting().dict, { ttlMs: 1000, maxEntries: 10, now: () => t, onLookup });
  await c.lookupWord("a");
  await c.lookupWord("a");
  t = 2000;
  await c.lookupWord("a");
  await c.wordsWithHanja("發", "발", 1);
  await c.wordsWithHanja("發", "발", 1);
  const failing = createCachedDictionary(counting(true).dict, { ttlMs: 1000, maxEntries: 10, now: () => 0, onLookup });
  await expect(failing.lookupWord("b")).rejects.toThrow();
  expect(seen).toEqual(["word:miss", "word:hit", "word:miss", "related:miss", "related:hit", "word:miss"]);
});

test("a throwing onLookup observer never breaks a lookup", async () => {
  const onLookup = () => {
    throw new Error("observer broke");
  };
  const c = createCachedDictionary(counting().dict, { ttlMs: 1000, maxEntries: 10, now: () => 0, onLookup });
  await expect(c.lookupWord("a")).resolves.toHaveLength(1);
  await expect(c.lookupWord("a")).resolves.toHaveLength(1);
});
