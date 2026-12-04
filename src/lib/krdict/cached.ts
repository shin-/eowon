import type { Dictionary } from "./types";

type Options = { ttlMs: number; maxEntries: number; now?: () => number };

/** In-memory cache of successful dictionary responses. Errors pass through uncached. */
export function createCachedDictionary(inner: Dictionary, { ttlMs, maxEntries, now = () => performance.now() }: Options): Dictionary {
  const store = new Map<string, { at: number; value: unknown }>();

  async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = store.get(key);
    if (hit && now() - hit.at <= ttlMs) return hit.value as T;
    store.delete(key);
    const value = await load();
    store.set(key, { at: now(), value });
    if (store.size > maxEntries) store.delete(store.keys().next().value!);
    return value;
  }

  return {
    lookupWord: (word) => cached(`w:${word}`, () => inner.lookupWord(word)),
    wordsWithHanja: (hanja, sound, page) =>
      cached(`h:${hanja}:${page}`, () => inner.wordsWithHanja(hanja, sound, page)),
  };
}
