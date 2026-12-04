import type { DictEntry } from "./krdict/types";

/**
 * Drops entries that repeat an earlier entry's headword and Hanja origin (e.g. 남성적 男性的
 * listed once as a noun and once as a determiner), keeping the first. Entries without an
 * origin are never collapsed: their meanings can differ entirely.
 * Dependency-free so client components can use it.
 */
export function dedupeEntries<T extends Pick<DictEntry, "word" | "origin">>(entries: T[], seen = new Set<string>()): T[] {
  return entries.filter((e) => {
    if (!e.origin) return true;
    const key = `${e.word}\u0000${e.origin}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
