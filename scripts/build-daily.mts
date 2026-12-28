// Builds data/daily.json, the "Hanja of the day" list: the characters taught in Korean schools (Unihan
// kKoreanEducationHanja), each with its easiest and most used krdict words. The words
// come from krdict's full export: see krdict-export.ts.
// Run: npx tsx scripts/build-daily.mts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { EXCLUDED, GLOSSES } from "../src/lib/daily/curated";
import { sortByUsage } from "../src/lib/daily/export";
import { cleanMeaning, MIN_WORDS, selectWords, shuffle, type DailyEntry } from "../src/lib/daily/select";
import { lookupHanja } from "../src/lib/hanja/data";
import { download, exportedWords } from "./krdict-export";

const UNIHAN = "https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip";
const LEVELS = ["초급", "중급", "고급"]; // beginner, intermediate, advanced
const SEED = 20261223;

async function schoolHanja(): Promise<string[]> {
  const name = "Unihan_OtherMappings.txt";
  const text = strFromU8(unzipSync(await download(UNIHAN), { filter: (f) => f.name === name })[name]);
  return [...text.matchAll(/^U\+([0-9A-F]+)\tkKoreanEducationHanja\t/gm)].map((m) => String.fromCodePoint(parseInt(m[1], 16)));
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
