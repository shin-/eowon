"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DailyView } from "@/lib/daily/data";
import { dayKey } from "@/lib/day";
import { PALETTE } from "@/lib/palette";
import { Colored } from "./Colored";
import { DailyRing } from "./DailyRing";

const COLOR = 0;

/** The day's character and its words. The browser asks for its own local date, so it changes at the visitor's midnight. */
export function DailyHanja() {
  const [entry, setEntry] = useState<DailyView | null>(null);
  const [failed, setFailed] = useState(false);
  /** The date last asked for; null when that request failed, so coming back to the tab tries again. */
  const requested = useRef<string | null>(null);

  const load = useCallback(() => {
    const day = dayKey(new Date());
    if (requested.current === day) return;
    requested.current = day;
    fetch(`/api/daily?date=${day}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DailyView>;
      })
      .then(
        (body) => {
          if (requested.current !== day) return; // a newer day was requested meanwhile
          setEntry(body);
          setFailed(false);
        },
        () => {
          if (requested.current !== day) return;
          requested.current = null;
          setFailed(true);
        },
      );
  }, []);

  useEffect(() => {
    load();
    // A tab left open overnight moves on when the visitor returns to it.
    const onReturn = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [load]);

  return (
    <section
      aria-labelledby="daily-heading"
      aria-busy={!entry && !failed}
      className="min-h-[44rem] rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-950 md:border-0 md:bg-transparent md:p-0 md:dark:bg-transparent"
    >
      <h2 id="daily-heading" className="text-sm font-medium text-stone-600 dark:text-stone-400">
        Hanja of the day
      </h2>
      {!entry && !failed && <p className="mt-4 text-sm text-stone-600 dark:text-stone-400">Loading…</p>}
      {!entry && failed && (
        <p className="mt-4 text-sm text-red-700 dark:text-red-400">
          Couldn&apos;t load today&apos;s hanja.{" "}
          <button type="button" className="underline" onClick={load}>
            Retry
          </button>
        </p>
      )}
      {entry && (
        <>
          {/* A readable ring needs a wide screen; phones get the full list. */}
          <div className="hidden md:block">
            <DailyRing entry={entry} color={COLOR} />
          </div>
          <div className="md:hidden">
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <p lang="ko" className={`font-hanja text-8xl leading-none ${PALETTE[COLOR]}`}>
                {entry.hanja}
              </p>
              <p lang="ko" className={`text-2xl ${PALETTE[COLOR]}`}>
                {entry.sounds.join(" · ")}
              </p>
              <p className="max-w-prose text-lg text-stone-700 dark:text-stone-300">{entry.meaning}</p>
            </div>
            <ul className="divide-y divide-stone-200 border-t border-stone-200 dark:divide-stone-800 dark:border-stone-800">
              {entry.words.map((w) => (
                <li key={`${w.word} ${w.origin}`}>
                  <Link href={`/?q=${encodeURIComponent(w.word)}`} className="flex flex-wrap items-baseline gap-x-3 py-1.5 hover:underline">
                    <span className="text-lg">
                      <Colored text={w.word} positions={w.highlight.word} colorIndex={COLOR} />
                    </span>
                    <span className="font-hanja text-stone-600 dark:text-stone-400">
                      <Colored text={w.origin} positions={w.highlight.origin} colorIndex={COLOR} />
                    </span>
                    <span className="text-sm text-stone-600 dark:text-stone-400">{w.gloss}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 text-center text-xs text-stone-600 dark:text-stone-400">
            Words adapted from the{" "}
            <a href="https://krdict.korean.go.kr/eng" className="underline">
              Korean Learners&apos; Dictionary
            </a>{" "}
            (국립국어원),{" "}
            <a href="https://creativecommons.org/licenses/by-sa/2.0/kr/" className="underline">
              CC BY-SA 2.0 KR
            </a>
          </p>
        </>
      )}
    </section>
  );
}
