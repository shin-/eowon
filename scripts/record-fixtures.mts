// Records raw krdict responses as test fixtures. The API key is scrubbed.
// Run: npx tsx --env-file=.env.local scripts/record-fixtures.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const KEY = process.env.KRDICT_API_KEY;
if (!KEY) throw new Error("KRDICT_API_KEY is not set");

const BASE = "https://krdict.korean.go.kr/api/search";
const OUT = join("src", "lib", "krdict", "__fixtures__");
mkdirSync(OUT, { recursive: true });

const word = { part: "word", translated: "y", trans_lang: "1", num: "10" };
const hanja = { ...word, advanced: "y", target: "4", method: "include", num: "20", sort: "popular" };
const sound = { ...word, advanced: "y", target: "1", method: "include", num: "20", sort: "popular" };

const jobs: [string, Record<string, string>, string?][] = [
  ["search-학교", { ...word, q: "학교" }],
  ["search-수도", { ...word, q: "수도" }],
  ["search-공부하다", { ...word, q: "공부하다" }],
  ["search-여자", { ...word, q: "여자" }],
  ["search-비율", { ...word, q: "비율" }],
  ["search-발전", { ...word, q: "발전" }],
  ["search-native", { ...word, q: "하늘" }],
  ["search-notfound", { ...word, q: "qwerty" }],
  ["hanja-發-p1", { ...hanja, q: "發", start: "1" }],
  ["hanja-發-p2", { ...hanja, q: "發", start: "2" }],
  ["hanja-發-lang2", { ...hanja, q: "發", start: "1", lang: "2" }],
  ["sound-발-p1", { ...sound, q: "발", start: "1" }],
  ["error-020", { ...word, q: "학교" }, "invalid"],
];

for (const [name, params, keyOverride] of jobs) {
  const url = new URL(BASE);
  url.searchParams.set("key", keyOverride ?? KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url);
  const body = (await res.text()).split(KEY).join("REDACTED");
  writeFileSync(join(OUT, `${name}.xml`), body);
  console.log(name, res.status, body.length);
}
