import "server-only";
import { cacheLife } from "next/cache";
import { createKrdictDictionary } from "./krdict/client";
import type { DictEntry, Dictionary, RelatedPage } from "./krdict/types";

let raw: Dictionary | undefined;

function rawDictionary(): Dictionary {
  if (!raw) {
    const key = process.env.KRDICT_API_KEY;
    if (!key) throw new Error("KRDICT_API_KEY is not set. Add it to .env.local or the container environment.");
    raw = createKrdictDictionary(key);
  }
  return raw;
}

// Dictionary data rarely changes, so successful responses are cached for about a day.
// Errors are thrown and therefore not cached.
async function lookupWordCached(word: string): Promise<DictEntry[]> {
  "use cache";
  cacheLife("days");
  return rawDictionary().lookupWord(word);
}

async function wordsWithHanjaCached(hanja: string, sound: string, page: number): Promise<RelatedPage> {
  "use cache";
  cacheLife("days");
  return rawDictionary().wordsWithHanja(hanja, sound, page);
}

export function getDictionary(): Dictionary {
  return { lookupWord: lookupWordCached, wordsWithHanja: wordsWithHanjaCached };
}
