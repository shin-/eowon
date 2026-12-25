// Builds data/daily.json, the "Hanja of the day" list: the characters taught in Korean schools (Unihan
// kKoreanEducationHanja), each with its easiest and most used krdict words. It reads krdict's full export, not its
// API, which stops answering after a few dozen requests in a row. The export (386 MB) comes from a GitHub copy of
// the official download, pinned to one version, and is kept in node_modules/.cache/krdict-export.
// Run: npx tsx scripts/build-daily.mts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { parseExport, sortByUsage, type ExportEntry } from "../src/lib/daily/export";
import { cleanMeaning, MIN_WORDS, selectWords, shuffle, type DailyEntry } from "../src/lib/daily/select";
import { lookupHanja } from "../src/lib/hanja/data";

const UNIHAN = "https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip";
const EXPORT = "https://raw.githubusercontent.com/spellcheck-ko/korean-dict-nikl/009b480a924c5c4b7ed83635769da6c519fc7ab3/krdict";
const FILES = 11;
const CACHE = join("node_modules", ".cache", "krdict-export");
const LEVELS = ["초급", "중급", "고급"]; // beginner, intermediate, advanced
const SEED = 20261223;

/** Explicit or insulting words, left out of a page everyone sees. They can still be searched. */
const EXCLUDED = new Set([
  "매춘부 賣春婦", "매춘 賣春", "매음 賣淫", "음란물 淫亂物", "음란 淫亂", "음탕하다 淫蕩하다", "음행 淫行", "남근 男根",
  "속궁합 속宮合", "성행위 性行爲", "성관계 性關係", "성욕 性慾", "정부 情婦", "흑인종 黑人種", "축구 畜狗",
]);
/** Replacements where krdict's first translation is offensive or misleading. */
const GLOSSES: Record<string, string> = { "고전 古典": "classics; old book", "흑인 黑人": "black person" };

async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function schoolHanja(): Promise<string[]> {
  const name = "Unihan_OtherMappings.txt";
  const text = strFromU8(unzipSync(await download(UNIHAN), { filter: (f) => f.name === name })[name]);
  return [...text.matchAll(/^U\+([0-9A-F]+)\tkKoreanEducationHanja\t/gm)].map((m) => String.fromCodePoint(parseInt(m[1], 16)));
}

async function exportedWords(): Promise<ExportEntry[]> {
  mkdirSync(CACHE, { recursive: true });
  const entries: ExportEntry[] = [];
  for (let n = 1; n <= FILES; n++) {
    const name = `${String(n).padStart(3, "0")}.xml`;
    const file = join(CACHE, name);
    if (!existsSync(file)) writeFileSync(file, await download(`${EXPORT}/${name}`));
    for (const e of parseExport(readFileSync(file, "utf8"))) entries.push(e);
  }
  return entries;
}

const [chars, all] = await Promise.all([schoolHanja(), exportedWords()]);
const levels = sortByUsage(all, LEVELS).map((level) =>
  level.flatMap((e) => {
    const key = `${e.word} ${e.origin}`;
    if (EXCLUDED.has(key)) return [];
    return GLOSSES[key] ? { ...e, glosses: [GLOSSES[key]] } : e;
  }),
);

const results: DailyEntry[] = [];
for (const hanja of chars) {
  const info = lookupHanja(hanja);
  const meaning = cleanMeaning(info?.en);
  if (!info || !meaning) continue;
  const words = selectWords(levels, hanja);
  if (words.length >= MIN_WORDS) results.push({ hanja, sounds: info.ko, meaning, words });
}
const entries = shuffle(results, SEED);
// One entry per line keeps diffs readable when the list is regenerated.
writeFileSync(join("data", "daily.json"), `[\n${entries.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`);
console.log(`${all.length} words read; ${entries.length} of ${chars.length} characters have at least ${MIN_WORDS} words`);
