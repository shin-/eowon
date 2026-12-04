import { PALETTE } from "@/lib/palette";

/**
 * Renders `text` code point by code point, coloring the listed positions.
 * - `colors`: palette index per code point (null = plain), for the word card.
 * - `positions` + `colorIndex`: one color for a set of positions, for related rows.
 */
export function Colored({
  text,
  colors,
  positions,
  colorIndex,
}: {
  text: string;
  colors?: (number | null | undefined)[];
  positions?: number[];
  colorIndex?: number;
}) {
  const marked = new Set(positions ?? []);
  return (
    <>
      {Array.from(text).map((ch, i) => {
        const c = colors ? colors[i] : marked.has(i) ? colorIndex : undefined;
        return c === null || c === undefined ? (
          <span key={i}>{ch}</span>
        ) : (
          <span key={i} className={PALETTE[c]}>
            {ch}
          </span>
        );
      })}
    </>
  );
}
