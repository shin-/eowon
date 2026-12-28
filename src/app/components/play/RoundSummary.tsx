"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { PALETTE } from "@/lib/palette";
import type { RoundState } from "@/lib/play/progress";
import { ATTEMPTS } from "@/lib/play/types";
import { Colored } from "../Colored";

export function RoundSummary({ number, round, focus }: { number: number; round: RoundState; focus: boolean }) {
  const { tries, solved, solution } = round;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  if (!solution) return null;

  const colors = solution.hanja.map((h) => h.color);
  const answer = solved ? tries.at(-1) : null;
  const misses = solved ? tries.slice(0, -1) : tries;
  const others = solution.alternates.filter((w) => w !== answer);
  const search = (w: string) => `/?q=${encodeURIComponent(w)}`;

  return (
    <section
      aria-labelledby={`round-${number}`}
      className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-950"
    >
      <h2 id={`round-${number}`} ref={heading} tabIndex={-1} className="flex justify-between text-sm font-medium outline-none">
        <span className="text-stone-600 dark:text-stone-400">Round {number}</span>{" "}
        <span>{solved ? `Solved on attempt ${tries.length} of ${ATTEMPTS}` : "Not this time"}</span>
      </h2>

      <div className="flex flex-wrap items-baseline gap-x-3">
        <Link href={search(solution.word)} lang="ko" className="text-3xl font-semibold hover:underline">
          <Colored text={solution.word} colors={colors} />
        </Link>
        <span lang="ko" className="font-hanja text-2xl">
          <Colored text={solution.hanja.map((h) => h.char).join("")} colors={colors} />
        </span>
        <span className="text-stone-700 dark:text-stone-300">{solution.gloss}</span>
      </div>

      <ul className="flex flex-col gap-2">
        {solution.hanja.map((h, i) => (
          <li key={i} className="flex items-baseline gap-3">
            <span lang="ko" className={`shrink-0 font-hanja text-2xl ${PALETTE[h.color]}`}>
              {h.char}
            </span>
            <span lang="ko" className={`shrink-0 ${PALETTE[h.color]}`}>
              {h.reading}
            </span>
            <span className="text-sm text-stone-600 dark:text-stone-400">{h.meaning}</span>
          </li>
        ))}
      </ul>

      {misses.length > 0 && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {solved ? "Earlier tries" : "Your tries"}:{" "}
          {misses.map((t, i) => (
            <span key={i}>
              {i > 0 && " · "}
              {t === null ? "skipped" : <span lang="ko">{t}</span>}
            </span>
          ))}
        </p>
      )}
      {answer && answer !== solution.word && (
        <p className="text-sm">
          Your answer, <Link href={search(answer)} lang="ko" className="underline">{answer}</Link>, is right too.
        </p>
      )}
      {others.length > 0 && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Also accepted:{" "}
          {others.map((w, i) => (
            <span key={w}>
              {i > 0 && ", "}
              <Link href={search(w)} lang="ko" className="underline">
                {w}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
