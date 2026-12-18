import type { Dictionary } from "./types";

type LookupKind = "word" | "related";
type Options = {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
  /** Called on every lookup with whether it was served from the cache (for metrics). */
  onLookup?: (kind: LookupKind, hit: boolean) => void;
};

/** In-memory cache of successful dictionary responses. Errors pass through uncached. */
export function createCachedDictionary(
  inner: Dictionary,
  { ttlMs, maxEntries, now = () => performance.now(), onLookup }: Options,
): Dictionary {
  const store = new Map<string, { at: number; value: unknown }>();

  async function cached<T>(kind: LookupKind, key: string, load: () => Promise<T>): Promise<T> {
    const hit = store.get(key);
    if (hit && now() - hit.at <= ttlMs) {
      onLookup?.(kind, true);
      return hit.value as T;
    }
    onLookup?.(kind, false);
    store.delete(key);
    const value = await load();
    store.set(key, { at: now(), value });
    if (store.size > maxEntries) store.delete(store.keys().next().value!);
    return value;
  }

  return {
    lookupWord: (word) => cached("word", `w:${word}`, () => inner.lookupWord(word)),
    wordsWithHanja: (hanja, sound, page) =>
      cached("related", `h:${hanja}:${page}`, () => inner.wordsWithHanja(hanja, sound, page)),
  };
}
