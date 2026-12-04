"use client";

import type { Segment } from "@/lib/breakdown/align";
import { PALETTE } from "@/lib/palette";

type HanjaSegment = Extract<Segment, { kind: "hanja" }>;

export function CharacterTile({
  segment,
  color,
  selected,
  onSelect,
}: {
  segment: HanjaSegment;
  color: number | undefined;
  selected: boolean;
  onSelect: () => void;
}) {
  const tint = color === undefined ? "" : PALETTE[color];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      title={`Words with ${segment.char}`}
      className={`flex w-28 flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition-colors ${
        selected
          ? "border-stone-800 bg-stone-100 ring-1 ring-stone-800 dark:border-stone-200 dark:bg-stone-800 dark:ring-stone-200"
          : "border-stone-300 bg-white hover:border-stone-500 dark:border-stone-700 dark:bg-stone-900"
      }`}
    >
      <span className={`font-hanja text-4xl leading-none ${tint}`}>{segment.char}</span>
      <span className={`text-base ${tint}`}>
        {segment.syllable}
        {segment.dictReading && <span className="opacity-70"> ({segment.dictReading})</span>}
      </span>
      {segment.gloss && <span className="text-xs leading-snug text-stone-600 dark:text-stone-400">{segment.gloss}</span>}
    </button>
  );
}
