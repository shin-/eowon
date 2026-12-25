import Link from "next/link";
import type { DailyView } from "@/lib/daily/data";
import { PALETTE } from "@/lib/palette";
import { Colored } from "./Colored";

/** Every entry has at least this many words, and more would shrink the circles below a readable size. */
const COUNT = 10;
/** Oval through the circle centers, as a share of the 46rem x 40rem box: wider than tall, to fit laptop screens. */
const RADIUS_X = 40;
const RADIUS_Y = 38.5;

const circle = "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border text-center";

/** The day's character in the middle with its easiest words around it, clockwise from the top. */
export function DailyRing({ entry, color }: { entry: DailyView; color: number }) {
  return (
    <div className="relative mx-auto h-[40rem] w-[46rem] max-w-full">
      <div className={`${circle} left-1/2 top-1/2 size-56 gap-1 border-stone-400 px-6 dark:border-stone-500`}>
        <p lang="ko" className={`font-hanja text-7xl leading-none ${PALETTE[color]}`}>
          {entry.hanja}
        </p>
        <p lang="ko" className={`text-xl ${PALETTE[color]}`}>
          {entry.sounds.join(" · ")}
        </p>
        <p title={entry.meaning} className="line-clamp-3 text-sm text-stone-700 dark:text-stone-300">
          {entry.meaning}
        </p>
      </div>
      <ol>
        {entry.words.slice(0, COUNT).map((w, i) => {
          const angle = (i / COUNT) * 2 * Math.PI - Math.PI / 2;
          return (
            <li key={`${w.word} ${w.origin}`}>
              <Link
                href={`/?q=${encodeURIComponent(w.word)}`}
                title={w.gloss}
                style={{ left: `${50 + RADIUS_X * Math.cos(angle)}%`, top: `${50 + RADIUS_Y * Math.sin(angle)}%` }}
                className={`${circle} size-35 border-stone-300 px-3 transition-colors hover:border-stone-500 hover:bg-white dark:border-stone-700 dark:hover:border-stone-400 dark:hover:bg-stone-900`}
              >
                <span className="text-lg leading-snug">
                  <Colored text={w.word} positions={w.highlight.word} colorIndex={color} />
                </span>
                <span className="font-hanja text-stone-600 dark:text-stone-400">
                  <Colored text={w.origin} positions={w.highlight.origin} colorIndex={color} />
                </span>
                <span className="line-clamp-2 text-xs text-stone-600 dark:text-stone-400">{w.gloss.split(";")[0]}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
