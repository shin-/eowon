import type { DictEntry } from "../krdict/types";

export type DailyWord = { word: string; origin: string; gloss: string };
export type DailyEntry = { hanja: string; sounds: string[]; meaning: string; words: DailyWord[] };

export const MIN_WORDS = 10;
export const MAX_WORDS = 15;

/** Endings krdict lists as separate headwords of the same noun (출발, 출발하다, 출발되다). */
const DERIVED = /(?:하다|되다|시키다|스럽다|롭다)$/;

/**
 * Words for one Hanja, given its entries per learner level (easiest first). Derived forms merge into
 * their noun when it is listed, and the group keeps its easiest, earliest position.
 */
export function selectWords(levels: DictEntry[][], hanja: string, max = MAX_WORDS): DailyWord[] {
  const groups = new Map<string, { row: DailyWord; isNoun: boolean }>();
  for (const { word, origin, glosses } of levels.flat()) {
    if (!origin?.includes(hanja) || !glosses[0] || /\s|^-|-$/.test(word)) continue; // no phrases or affixes
    const derived = DERIVED.test(word) && DERIVED.test(origin);
    const key = `${derived ? word.replace(DERIVED, "") : word}\u0000${derived ? origin.replace(DERIVED, "") : origin}`;
    const group = groups.get(key);
    if (!group) groups.set(key, { row: { word, origin, gloss: glosses[0] }, isNoun: !derived });
    else if (!group.isNoun && !derived) Object.assign(group, { row: { word, origin, gloss: glosses[0] }, isNoun: true });
  }
  return [...groups.values()].slice(0, max).map((g) => g.row);
}

/** Unihan definition without its radical, astronomy and divination notes; undefined if nothing else is left. */
export function cleanMeaning(en: string | undefined): string | undefined {
  const parts = (en ?? "").split(";").map((p) => p.trim()).filter((p) => p && !/\b(?:radical|lunar mansion|trigram|hexagram)\b/i.test(p));
  return parts.slice(0, 4).join("; ") || undefined;
}

/** Deterministic Fisher–Yates shuffle (mulberry32), so regenerating the same data gives the same order. */
export function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let a = seed;
  const random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
