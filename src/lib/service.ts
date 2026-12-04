import { alignWord, type Breakdown } from "./breakdown/align";
import { KrdictError, type DictEntry, type Dictionary, type RelatedPage } from "./krdict/types";

export type WordCard = { entry: DictEntry; breakdown: Breakdown | null /* null = no Hanja origin */ };
export type WordResult =
  | { status: "ok"; cards: WordCard[] }
  | { status: "not-found" }
  | { status: "error"; message: string };

const HAN = /\p{Script=Han}/u;

export function errorMessage(err: unknown): string {
  const code = err instanceof KrdictError ? err.code : "";
  if (code === "010") return "Daily dictionary limit reached — try again tomorrow.";
  if (code === "020" || code === "021") return "Dictionary API key is invalid or disabled.";
  return "Couldn't reach the dictionary. Try again.";
}

export async function getWordResults(dict: Dictionary, q: string): Promise<WordResult> {
  let entries: DictEntry[];
  try {
    entries = await dict.lookupWord(q);
  } catch (err) {
    if (!(err instanceof KrdictError)) console.error("word lookup failed", err);
    return { status: "error", message: errorMessage(err) };
  }
  if (entries.length === 0) return { status: "not-found" };
  return {
    status: "ok",
    cards: entries.map((entry) => ({
      entry,
      breakdown: entry.origin && HAN.test(entry.origin) ? alignWord(entry.word, entry.origin) : null,
    })),
  };
}

export async function getRelated(
  dict: Dictionary,
  p: { hanja: string; sound: string; page: number; excludeId?: string },
): Promise<RelatedPage> {
  const page = await dict.wordsWithHanja(p.hanja, p.sound, p.page);
  return {
    entries: page.entries.filter((e) => e.origin?.includes(p.hanja) && e.id !== p.excludeId),
    hasMore: page.hasMore,
  };
}
