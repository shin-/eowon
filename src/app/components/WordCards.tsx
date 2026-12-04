"use client";

import { useState } from "react";
import type { Breakdown } from "@/lib/breakdown/align";
import type { WordCard } from "@/lib/service";
import { CharacterTile } from "./CharacterTile";
import { Colored } from "./Colored";
import { RelatedPanel } from "./RelatedPanel";

/** Which tile is selected: card, alternative spelling, and segment within it. */
type Open = { cardId: string; variant: number; index: number; char: string; sound: string };

function BreakdownRow({
  breakdown,
  colors,
  isSelected,
  onSelect,
}: {
  breakdown: Breakdown;
  colors: Record<string, number>;
  isSelected: (index: number) => boolean;
  onSelect: (index: number, char: string, sound: string) => void;
}) {
  if (!breakdown.aligned) {
    return (
      <p className="text-sm text-stone-500">
        <span className="font-hanja text-xl text-stone-800 dark:text-stone-200">{breakdown.hanja}</span> — couldn&apos;t match
        each character to its syllable with confidence.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-stretch gap-2">
      {breakdown.segments.map((s, i) =>
        s.kind === "hanja" ? (
          <CharacterTile key={i} segment={s} color={colors[s.char]} selected={isSelected(i)} onSelect={() => onSelect(i, s.char, s.syllable)} />
        ) : (
          <span key={i} className="flex items-center px-2 text-xl text-stone-500">
            {s.text}
          </span>
        ),
      )}
    </div>
  );
}

export function WordCards({ cards }: { cards: WordCard[] }) {
  const [open, setOpen] = useState<Open | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {cards.map(({ entry, breakdowns, colors, headwordColors }) => {
        const displayOrigin = (entry.origin ?? "").split("/").map((p) => p.trim()).join(" / ");
        return (
          <article key={entry.id} className="rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-950">
            <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-2xl font-semibold">
                <Colored text={entry.word} colors={headwordColors} />
              </h2>
              {entry.origin && (
                <span className="font-hanja text-2xl">
                  <Colored text={displayOrigin} colors={Array.from(displayOrigin).map((ch) => colors[ch])} />
                </span>
              )}
              {entry.pos && <span className="text-sm text-stone-500">{entry.pos}</span>}
              {entry.glosses.length > 0 && (
                <span className="text-stone-700 dark:text-stone-300">— {entry.glosses.slice(0, 2).join("; ")}</span>
              )}
            </header>

            {breakdowns.length === 0 && <p className="text-sm text-stone-500">No Hanja origin.</p>}

            {breakdowns.length > 1 && (
              <p className="mb-2 text-sm text-stone-500">Written {breakdowns.length} ways:</p>
            )}

            <div className="flex flex-col gap-3">
              {breakdowns.map((breakdown, v) => (
                <BreakdownRow
                  key={v}
                  breakdown={breakdown}
                  colors={colors}
                  isSelected={(i) => open?.cardId === entry.id && open.variant === v && open.index === i}
                  onSelect={(i, char, sound) =>
                    setOpen((o) =>
                      o?.cardId === entry.id && o.variant === v && o.index === i
                        ? null
                        : { cardId: entry.id, variant: v, index: i, char, sound },
                    )
                  }
                />
              ))}
            </div>

            {open?.cardId === entry.id && (
              <RelatedPanel
                key={`${open.variant}:${open.index}:${open.char}`}
                hanja={open.char}
                sound={open.sound}
                excludeId={entry.id}
                color={colors[open.char]}
              />
            )}
          </article>
        );
      })}
    </div>
  );
}
