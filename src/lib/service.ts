import { alignOrigins, hanjaAtWordPositions, type Breakdown } from "./breakdown/align";
import { assignColors, headwordColors } from "./colors";
import { dedupeEntries } from "./dedupe";
import { KrdictError, type DictEntry, type Dictionary } from "./krdict/types";

/**
 * breakdowns: one per alternative origin spelling; empty = no Hanja origin.
 * colors: palette index per Hanja in this card, assigned page-wide; headwordColors: palette index per code point of the word.
 */
export type WordCard = {
  entry: DictEntry;
  breakdowns: Breakdown[];
  colors: Record<string, number>;
  headwordColors: (number | null)[];
};
export type WordResult =
  | { status: "ok"; cards: WordCard[] }
  | { status: "not-found" }
  | { status: "error"; message: string; error: unknown };

/** Code-point indexes of the clicked Hanja in a related row (origin) and of its paired syllable (word). */
export type Highlight = { word: number[]; origin: number[] };
export type RelatedRow = DictEntry & { highlight: Highlight };
export type RelatedResult = { entries: RelatedRow[]; hasMore: boolean };

export function highlightFor(entry: Pick<DictEntry, "word" | "origin">, hanja: string): Highlight {
  const origin: number[] = [];
  Array.from(entry.origin ?? "").forEach((c, i) => {
    if (c === hanja) origin.push(i);
  });
  const word = new Set<number>();
  for (const b of alignOrigins(entry.word, entry.origin)) {
    hanjaAtWordPositions(entry.word, b).forEach((c, i) => {
      if (c === hanja) word.add(i);
    });
  }
  return { word: [...word].sort((a, b) => a - b), origin };
}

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
    console.error(`word lookup failed (q=${q})`, err);
    return { status: "error", message: errorMessage(err), error: err };
  }
  if (entries.length === 0) return { status: "not-found" };
  entries = dedupeEntries(entries);
  // One color map for the whole page, so a Hanja keeps its color across cards and different Hanja differ.
  const pageColors = new Map<string, number>();
  return {
    status: "ok",
    cards: entries.map((entry) => {
      const breakdowns = alignOrigins(entry.word, entry.origin);
      assignColors(breakdowns, pageColors);
      const colors = new Map(
        breakdowns
          .flatMap((b) => (b.aligned ? b.segments : []))
          .flatMap((s) => (s.kind === "hanja" ? [[s.char, pageColors.get(s.char)!] as const] : [])),
      );
      return {
        entry,
        breakdowns,
        colors: Object.fromEntries(colors),
        headwordColors: headwordColors(entry.word, breakdowns, colors),
      };
    }),
  };
}

export async function getRelated(
  dict: Dictionary,
  p: { hanja: string; sound: string; page: number; excludeId?: string },
): Promise<RelatedResult> {
  const page = await dict.wordsWithHanja(p.hanja, p.sound, p.page);
  return {
    entries: dedupeEntries(page.entries)
      .filter((e) => e.origin?.includes(p.hanja) && e.id !== p.excludeId)
      .map((e) => ({ ...e, highlight: highlightFor(e, p.hanja) })),
    hasMore: page.hasMore,
  };
}
