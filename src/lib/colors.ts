import { hanjaAtWordPositions, type Breakdown } from "./breakdown/align";

/** Character colors: Tailwind 600 shades in light mode, 400 in dark mode. Listed literally so Tailwind generates them. */
export const PALETTE = [
  "text-orange-600 dark:text-orange-400",
  "text-sky-600 dark:text-sky-400",
  "text-emerald-600 dark:text-emerald-400",
  "text-violet-600 dark:text-violet-400",
  "text-rose-600 dark:text-rose-400",
  "text-amber-600 dark:text-amber-400",
] as const;

/** Palette index per Hanja, by first appearance across a card's aligned spellings. */
export function assignColors(breakdowns: Breakdown[]): Map<string, number> {
  const colors = new Map<string, number>();
  for (const b of breakdowns) {
    if (!b.aligned) continue;
    for (const s of b.segments) {
      if (s.kind === "hanja" && !colors.has(s.char)) colors.set(s.char, colors.size % PALETTE.length);
    }
  }
  return colors;
}

/**
 * Palette index per code point of the headword: a syllable is colored only when every
 * aligned spelling pairs it with the same Hanja.
 */
export function headwordColors(word: string, breakdowns: Breakdown[], colors: Map<string, number>): (number | null)[] {
  const aligned = breakdowns.filter((b) => b.aligned);
  const maps = aligned.map((b) => hanjaAtWordPositions(word, b));
  return Array.from(word).map((_, i) => {
    if (maps.length === 0) return null;
    const char = maps[0][i];
    if (char === null || maps.some((m) => m[i] !== char)) return null;
    return colors.get(char) ?? null;
  });
}
