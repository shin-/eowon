import { expect, test, vi } from "vitest";
import { getRelated, getWordResults, highlightFor } from "./service";
import { KrdictError, type DictEntry, type Dictionary } from "./krdict/types";

const e = (id: string, word: string, origin: string | null): DictEntry => ({
  id, word, supNo: 0, origin, pos: "명사", glosses: ["gloss"],
});
const fake = (o: { word?: DictEntry[]; related?: DictEntry[]; hasMore?: boolean; throws?: Error }): Dictionary => ({
  async lookupWord() {
    if (o.throws) throw o.throws;
    return o.word ?? [];
  },
  async wordsWithHanja() {
    if (o.throws) throw o.throws;
    return { entries: o.related ?? [], hasMore: o.hasMore ?? false };
  },
});

test("homographs become separate cards, in dictionary order", async () => {
  const r = await getWordResults(fake({ word: [e("1", "수도", "首都"), e("2", "수도", "水道")] }), "수도");
  expect(r.status === "ok" && r.cards.map((c) => c.entry.origin)).toEqual(["首都", "水道"]);
});

test("cards carry an aligned breakdown", async () => {
  const r = await getWordResults(fake({ word: [e("1", "발전", "發展")] }), "발전");
  expect(r.status === "ok" && r.cards[0].breakdowns.map((b) => b.aligned)).toEqual([true]);
});

test("native word -> card with no breakdowns", async () => {
  const r = await getWordResults(fake({ word: [e("3", "하늘", null)] }), "하늘");
  expect(r.status === "ok" && r.cards[0].breakdowns).toEqual([]);
});

test("loanword-style origin without Hanja -> no breakdowns", async () => {
  const r = await getWordResults(fake({ word: [e("4", "버스", "bus")] }), "버스");
  expect(r.status === "ok" && r.cards[0].breakdowns).toEqual([]);
});

test("slash-separated alternative origins give one aligned breakdown each (어원 語源/語原)", async () => {
  const r = await getWordResults(fake({ word: [e("67049", "어원", "語源/語原")] }), "어원");
  const chars = r.status === "ok" &&
    r.cards[0].breakdowns.map((b) => (b.aligned ? b.segments.map((s) => (s.kind === "hanja" ? s.char : s.text)).join("") : null));
  expect(chars).toEqual(["語源", "語原"]);
});

test("alternatives tolerate spaces around the slash and drop empty parts", async () => {
  const r = await getWordResults(fake({ word: [e("1", "어원", " 語源 / 語原 /")] }), "어원");
  expect(r.status === "ok" && r.cards[0].breakdowns.map((b) => b.aligned)).toEqual([true, true]);
});

test("nothing found (e.g. English input)", async () => {
  expect(await getWordResults(fake({ word: [] }), "hello")).toEqual({ status: "not-found" });
});

test("krdict limit -> friendly error, carrying the original error", async () => {
  const err = new KrdictError("010");
  const r = await getWordResults(fake({ throws: err }), "학교");
  expect(r).toEqual({ status: "error", message: "Daily dictionary limit reached — try again tomorrow.", error: err });
});

test("bad key -> friendly error", async () => {
  const r = await getWordResults(fake({ throws: new KrdictError("020") }), "학교");
  expect(r).toMatchObject({ status: "error", message: "Dictionary API key is invalid or disabled." });
});

test("network or unknown error -> generic message", async () => {
  expect(await getWordResults(fake({ throws: new KrdictError("network") }), "학교")).toMatchObject({
    status: "error",
    message: "Couldn't reach the dictionary. Try again.",
  });
  expect(await getWordResults(fake({ throws: new Error("boom") }), "학교")).toMatchObject({ status: "error" });
});

test("related: filters to entries containing the hanja and excludes by id, not spelling", async () => {
  const page = await getRelated(
    fake({ related: [e("10", "발전", "發展"), e("11", "발전", "發電"), e("12", "발달", "發達"), e("13", "발", "足")] }),
    { hanja: "發", sound: "발", page: 1, excludeId: "10" },
  );
  expect(page.entries.map((x) => x.id)).toEqual(["11", "12"]);
});

test("related: hasMore passes through", async () => {
  const page = await getRelated(fake({ related: [], hasMore: true }), { hanja: "發", sound: "발", page: 1 });
  expect(page.hasMore).toBe(true);
});

test("krdict errors on word lookup are logged on the server", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  await getWordResults(fake({ throws: new KrdictError("parse", "Malformed krdict response") }), "학교");
  expect(spy).toHaveBeenCalledWith(expect.stringContaining("word lookup failed"), expect.objectContaining({ code: "parse" }));
  spy.mockRestore();
});

const hl = (word: string, origin: string, hanja = "發") => highlightFor(e("x", word, origin), hanja);

test("highlight: simple", () => expect(hl("발달", "發達")).toEqual({ word: [0], origin: [0] }));

test("highlight: hybrid", () => expect(hl("개발하다", "開發하다")).toEqual({ word: [1], origin: [1] }));

test("highlight: character twice", () =>
  expect(hl("노발대발하다", "怒發大發하다")).toEqual({ word: [1, 3], origin: [1, 3] }));

test("highlight: unaligned row colors only the hanja", () =>
  expect(hl("발전", "發展的")).toEqual({ word: [], origin: [0] }));

test("highlight: slash alternatives, only aligned spellings with the char count", () =>
  expect(hl("어원", "語源/語原", "原")).toEqual({ word: [1], origin: [4] }));

test("getRelated rows carry highlights", async () => {
  const page = await getRelated(fake({ related: [e("12", "발달", "發達")] }), { hanja: "發", sound: "발", page: 1 });
  expect(page.entries[0].highlight).toEqual({ word: [0], origin: [0] });
});

test("cards carry character colors and headword colors computed on the server", async () => {
  const r = await getWordResults(fake({ word: [e("67049", "어원", "語源/語原")] }), "어원");
  expect(r.status === "ok" && r.cards[0].colors).toEqual({ 語: 0, 源: 1, 原: 2 });
  expect(r.status === "ok" && r.cards[0].headwordColors).toEqual([0, null]);
});

test("colors are assigned across the whole page: each distinct Hanja gets its own color", async () => {
  const r = await getWordResults(
    fake({ word: [e("1", "인도", "印度"), e("2", "인도", "人道"), e("3", "인도", "引導"), e("4", "인도", "引渡")] }),
    "인도",
  );
  expect(r.status === "ok" && r.cards.map((c) => c.colors)).toEqual([
    { 印: 0, 度: 1 },
    { 人: 2, 道: 3 },
    { 引: 4, 導: 5 },
    { 引: 4, 渡: 6 },
  ]);
  expect(r.status === "ok" && r.cards[3].headwordColors).toEqual([4, 6]);
});

test("entries with the same headword and Hanja collapse to the first (남성적 noun + determiner)", async () => {
  const r = await getWordResults(
    fake({ word: [e("37107", "남성적", "男性的"), e("37105", "남성적", "男性的"), e("1", "남성", "男聲")] }),
    "남성적",
  );
  expect(r.status === "ok" && r.cards.map((c) => c.entry.id)).toEqual(["37107", "1"]);
});

test("homographs with different Hanja are all kept", async () => {
  const r = await getWordResults(fake({ word: [e("1", "수도", "水道"), e("2", "수도", "首都"), e("3", "수도", "修道")] }), "수도");
  expect(r.status === "ok" && r.cards).toHaveLength(3);
});

test("native duplicates (no origin) are not collapsed", async () => {
  const r = await getWordResults(fake({ word: [e("1", "배", null), e("2", "배", null)] }), "배");
  expect(r.status === "ok" && r.cards).toHaveLength(2);
});

test("related rows: duplicates of the same word and Hanja collapse to the first", async () => {
  const page = await getRelated(
    fake({ related: [e("37107", "남성적", "男性的"), e("37105", "남성적", "男性的"), e("9", "남성", "男性")] }),
    { hanja: "男", sound: "남", page: 1 },
  );
  expect(page.entries.map((x) => x.id)).toEqual(["37107", "9"]);
});
