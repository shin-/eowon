"use client";

import type { Segment } from "@/lib/breakdown/align";

type HanjaSegment = Extract<Segment, { kind: "hanja" }>;

export function CharacterTile({
  segment,
  selected,
  onSelect,
}: {
  segment: HanjaSegment;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      title={`Words with ${segment.char}`}
      className={`flex w-28 flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition-colors ${
        selected
          ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40"
          : "border-stone-300 bg-white hover:border-stone-500 dark:border-stone-700 dark:bg-stone-900"
      }`}
    >
      <span className="font-hanja text-4xl leading-none">{segment.char}</span>
      <span className="text-base">
        {segment.syllable}
        {segment.dictReading && <span className="text-stone-500"> ({segment.dictReading})</span>}
      </span>
      {segment.gloss && <span className="text-xs leading-snug text-stone-600 dark:text-stone-400">{segment.gloss}</span>}
    </button>
  );
}
