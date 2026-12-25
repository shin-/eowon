import { expect, test } from "vitest";
import { countUsage, parseExport } from "./export";

const feat = (att: string, val: string) => `<feat att="${att}" val="${val}" />`;
const entry = (id: string, word: string, { unit = "단어", level = "초급", origin = "", en = ["x"], examples = [] as string[] } = {}) => `
<LexicalEntry att="id" val="${id}">
  ${feat("homonym_number", "2")} ${feat("lexicalUnit", unit)} ${feat("partOfSpeech", "명사")}
  <Lemma>${feat("writtenForm", word)}</Lemma>
  ${origin && feat("origin", origin)}
  <WordForm>${feat("type", "활용")}<FormRepresentation>${feat("writtenForm", "other")}</FormRepresentation></WordForm>
  ${feat("vocabularyLevel", level)}
  ${en.map((g) => `<Sense att="id" val="1">
    ${examples.map((x) => `<SenseExample>${feat("type", "구")} ${feat("example", x)}</SenseExample>`).join("")}
    <Equivalent>${feat("language", "일본어")} ${feat("lemma", "せ")}</Equivalent>
    <Equivalent>${feat("language", "영어")} ${feat("lemma", g)}</Equivalent></Sense>`).join("")}
</LexicalEntry>`;

test("reads the word, Hanja, level, English and examples", () => {
  expect(parseExport(entry("7", "세상", { origin: "世上", en: ["world", "one&apos;s &amp;quot;life&amp;quot;"], examples: ["넓은 세상."] }))).toEqual([
    { id: "7", word: "세상", supNo: 2, origin: "世上", pos: "명사", glosses: ["world", `one's "life"`], level: "초급", examples: ["넓은 세상.", "넓은 세상."] },
  ]);
});

test("skips idioms and proverbs, and has a null origin for native words", () => {
  const got = parseExport(entry("1", "가다") + entry("2", "세상을 떠나다", { unit: "관용구" }));
  expect(got.map((e) => [e.word, e.origin])).toEqual([["가다", null]]);
});

test("a sense without an English equivalent gives no gloss", () => {
  expect(parseExport(entry("1", "가", { en: ["(no equivalent expression)"] }))[0].glosses).toEqual([]);
});

test("usage counts a word with its particles and endings, once per longest match", () => {
  const e = (word: string, ...examples: string[]) => ({ word, examples });
  const usage = countUsage([
    e("세상"), e("세상에"), e("출발하다"), e("출발"), e("먹다"),
    e("가다", "세상이 넓다.", "이 세상에!", "내일 출발했다", "출발을 하다", "밥을 먹는다"),
  ]);
  expect(usage.get("세상")).toBe(1);
  expect(usage.get("세상에")).toBe(1);
  expect(usage.get("출발하다")).toBe(1);
  expect(usage.get("출발")).toBe(1);
  expect(usage.get("먹다")).toBe(1);
});

test("a word's own examples don't count toward it", () => {
  expect(countUsage([{ word: "세상", examples: ["세상이 넓다"] }]).get("세상") ?? 0).toBe(0);
});
