import daily from "../../../data/daily.json";
import { highlightFor, type Highlight } from "../service";
import { pickForDay } from "./pick";
import type { DailyEntry, DailyWord } from "./select";

/** What the browser gets: one entry, with the positions to color in each word. */
export type DailyView = Omit<DailyEntry, "words"> & { words: (DailyWord & { highlight: Highlight })[] };

/** The Hanja for a calendar date (YYYY-MM-DD), or null if the date is invalid. */
export function getDaily(day: string): DailyView | null {
  const entry = pickForDay(daily as DailyEntry[], day);
  if (!entry) return null;
  return { ...entry, words: entry.words.map((w) => ({ ...w, highlight: highlightFor(w, entry.hanja) })) };
}
