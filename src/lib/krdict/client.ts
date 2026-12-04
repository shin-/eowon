import { parseSearchResponse } from "./parse";
import { KrdictError, type Dictionary, type SearchPage } from "./types";

const BASE = "https://krdict.korean.go.kr/api/search";
const PAGE_SIZE = 20;
const TIMEOUT_MS = 10_000;

export function createKrdictDictionary(apiKey: string, fetchImpl: typeof fetch = fetch): Dictionary {
  async function search(params: Record<string, string>): Promise<SearchPage> {
    const url = new URL(BASE);
    url.searchParams.set("key", apiKey);
    for (const [k, v] of Object.entries({ part: "word", translated: "y", trans_lang: "1", ...params })) {
      url.searchParams.set(k, v);
    }
    let body: string;
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      body = await res.text();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error(`krdict request failed (q=${params.q}): ${reason}`);
      throw new KrdictError("network", "Could not reach krdict");
    }
    return parseSearchResponse(body);
  }

  return {
    async lookupWord(word) {
      const page = await search({ q: word, num: "100" });
      return page.entries.filter((e) => e.word === word);
    },
    async wordsWithHanja(hanja, _sound, page) {
      const result = await search({
        q: hanja,
        advanced: "y",
        target: "4",
        method: "include",
        sort: "popular",
        num: String(PAGE_SIZE),
        start: String(page),
      });
      return { entries: result.entries, hasMore: page * PAGE_SIZE < result.total };
    },
  };
}
