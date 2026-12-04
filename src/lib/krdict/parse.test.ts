import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parseSearchResponse } from "./parse";
import { createKrdictDictionary } from "./client";

const fx = (name: string) => readFileSync(join(__dirname, "__fixtures__", name), "utf8");
const respond = (body: string) => async () => new Response(body);

test("학교: entry with origin 學校 and an English gloss", () => {
  const e = parseSearchResponse(fx("search-학교.xml")).entries.find((e) => e.word === "학교")!;
  expect(e).toMatchObject({ id: "73276", supNo: 0, origin: "學校", pos: "명사" });
  expect(e.glosses[0]).toBe("school");
});

test("total is parsed", () => {
  expect(parseSearchResponse(fx("hanja-發-p1.xml")).total).toBe(320);
});

test("수도: homographs with distinct origins and sup_no", () => {
  const exact = parseSearchResponse(fx("search-수도.xml")).entries.filter((e) => e.word === "수도");
  expect(exact.map((e) => [e.supNo, e.origin])).toEqual([
    [1, "水道"],
    [2, "首都"],
    [3, "修道"],
  ]);
});

test("native word has null origin", () => {
  const e = parseSearchResponse(fx("search-native.xml")).entries.find((e) => e.word === "하늘")!;
  expect(e.origin).toBeNull();
});

test("multi-word entry without pos parses with empty pos", () => {
  const e = parseSearchResponse(fx("search-수도.xml")).entries.find((e) => e.word === "수도 요금")!;
  expect(e.pos).toBe("");
});

test("not found -> zero entries", () => {
  expect(parseSearchResponse(fx("search-notfound.xml"))).toEqual({ total: 0, entries: [] });
});

test("error response throws KrdictError with code", () => {
  expect(() => parseSearchResponse(fx("error-020.xml"))).toThrow(expect.objectContaining({ code: "020" }));
});

test("garbage throws KrdictError parse", () => {
  expect(() => parseSearchResponse("<html>oops")).toThrow(expect.objectContaining({ code: "parse" }));
});

test("lookupWord keeps exact headword matches only", async () => {
  const d = createKrdictDictionary("K", respond(fx("search-학교.xml")));
  expect((await d.lookupWord("학교")).map((e) => e.word)).toEqual(["학교"]);
});

test("lookupWord builds an English-translated word search", async () => {
  const calls: URL[] = [];
  const d = createKrdictDictionary("K", async (u) => {
    calls.push(new URL(String(u)));
    return new Response(fx("search-학교.xml"));
  });
  await d.lookupWord("학교");
  const p = calls[0].searchParams;
  expect([p.get("q"), p.get("part"), p.get("translated"), p.get("trans_lang"), p.get("key")]).toEqual([
    "학교", "word", "y", "1", "K",
  ]);
});

test("wordsWithHanja builds a target=4 search, page maps to start", async () => {
  const calls: URL[] = [];
  const d = createKrdictDictionary("K", async (u) => {
    calls.push(new URL(String(u)));
    return new Response(fx("hanja-發-p2.xml"));
  });
  const page = await d.wordsWithHanja("發", "발", 2);
  const p = calls[0].searchParams;
  expect([p.get("advanced"), p.get("target"), p.get("method"), p.get("q"), p.get("start"), p.get("num"), p.get("sort")])
    .toEqual(["y", "4", "include", "發", "2", "20", "popular"]);
  expect(page.entries).toHaveLength(20);
  expect(page.hasMore).toBe(true); // 2*20 < 320
});

test("hasMore false on last page", async () => {
  const d = createKrdictDictionary("K", respond(fx("hanja-發-p2.xml")));
  expect((await d.wordsWithHanja("發", "발", 16)).hasMore).toBe(false); // 16*20 = 320
});

test("network failure -> KrdictError network", async () => {
  const d = createKrdictDictionary("K", async () => {
    throw new Error("ECONNRESET");
  });
  await expect(d.lookupWord("학교")).rejects.toMatchObject({ code: "network" });
});

test("HTTP error status -> KrdictError network", async () => {
  const d = createKrdictDictionary("K", async () => new Response("bad gateway", { status: 502 }));
  await expect(d.lookupWord("학교")).rejects.toMatchObject({ code: "network" });
});

test("어원: origin with slash-separated alternatives is kept verbatim", () => {
  const e = parseSearchResponse(fx("search-어원.xml")).entries.find((e) => e.word === "어원")!;
  expect(e.origin).toBe("語源/語原");
});
