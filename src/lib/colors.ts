import { hanjaAtWordPositions, type Breakdown } from "./breakdown/align";

import { PALETTE } from "./palette";

export { PALETTE };

/**
 * Palette index per Hanja, by first appearance across the aligned spellings. Pass the page's map to keep
 * assigning from where earlier cards left off (it is extended in place and returned).
 */
export function assignColors(breakdowns: Breakdown[], colors = new Map<string, number>()): Map<string, number> {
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
