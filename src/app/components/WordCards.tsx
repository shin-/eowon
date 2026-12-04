"use client";

import { useState } from "react";
import type { WordCard } from "@/lib/service";
import { CharacterTile } from "./CharacterTile";
import { RelatedPanel } from "./RelatedPanel";

type Open = { cardId: string; index: number; char: string; sound: string };

export function WordCards({ cards }: { cards: WordCard[] }) {
  const [open, setOpen] = useState<Open | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {cards.map(({ entry, breakdown }) => (
        <article key={entry.id} className="rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-950">
          <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-2xl font-semibold">{entry.word}</h2>
            {entry.origin && <span className="font-hanja text-2xl">{entry.origin}</span>}
            {entry.pos && <span className="text-sm text-stone-500">{entry.pos}</span>}
            {entry.glosses.length > 0 && (
              <span className="text-stone-700 dark:text-stone-300">— {entry.glosses.slice(0, 2).join("; ")}</span>
            )}
          </header>

          {breakdown === null && <p className="text-sm text-stone-500">No Hanja origin.</p>}

          {breakdown && !breakdown.aligned && (
            <p className="text-sm text-stone-500">
              <span className="font-hanja text-xl text-stone-800 dark:text-stone-200">{breakdown.hanja}</span> — couldn&apos;t
              match each character to its syllable with confidence.
            </p>
          )}

          {breakdown?.aligned && (
            <div className="flex flex-wrap items-stretch gap-2">
              {breakdown.segments.map((s, i) =>
                s.kind === "hanja" ? (
                  <CharacterTile
                    key={i}
                    segment={s}
                    selected={open?.cardId === entry.id && open.index === i}
                    onSelect={() =>
                      setOpen((o) =>
                        o?.cardId === entry.id && o.index === i ? null : { cardId: entry.id, index: i, char: s.char, sound: s.syllable },
                      )
                    }
                  />
                ) : (
                  <span key={i} className="flex items-center px-2 text-xl text-stone-500">
                    {s.text}
                  </span>
                ),
              )}
            </div>
          )}

          {open?.cardId === entry.id && (
            <RelatedPanel key={`${open.index}:${open.char}`} hanja={open.char} sound={open.sound} excludeId={entry.id} />
          )}
        </article>
      ))}
    </div>
  );
}
