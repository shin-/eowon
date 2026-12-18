import { CACHE_KINDS, ERROR_KINDS, type CacheKind, type ErrorKind } from "./events";

/** One day as stored: word -> count for rankings, field -> count for errors and cache. */
export type RawDay = {
  search: Record<string, number>;
  notfound: Record<string, number>;
  error: Record<string, number>;
  cache: Record<string, number>;
};
export type Ranked = { word: string; count: number }[];
export type Report = {
  searches: number;
  notFound: number;
  topSearches: Ranked;
  topNotFound: Ranked;
  errors: Record<ErrorKind, number>;
  errorTotal: number;
  cache: Record<CacheKind, { hit: number; miss: number }>;
};

function sumInto(acc: Map<string, number>, rec: Record<string, number>) {
  for (const [k, v] of Object.entries(rec)) acc.set(k, (acc.get(k) ?? 0) + (Number(v) || 0));
}

function rank(acc: Map<string, number>, topN: number): Ranked {
  return [...acc]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0))
    .slice(0, topN);
}

const total = (acc: Map<string, number>) => [...acc.values()].reduce((a, b) => a + b, 0);

/** Merges days (a week or month) into totals and top-N rankings. */
export function summarize(days: RawDay[], topN = 50): Report {
  const search = new Map<string, number>();
  const notfound = new Map<string, number>();
  const error = new Map<string, number>();
  const cache = new Map<string, number>();
  for (const d of days) {
    sumInto(search, d.search);
    sumInto(notfound, d.notfound);
    sumInto(error, d.error);
    sumInto(cache, d.cache);
  }
  const errors = Object.fromEntries(ERROR_KINDS.map((k) => [k, error.get(k) ?? 0])) as Record<ErrorKind, number>;
  return {
    searches: total(search),
    notFound: total(notfound),
    topSearches: rank(search, topN),
    topNotFound: rank(notfound, topN),
    errors,
    errorTotal: Object.values(errors).reduce((a, b) => a + b, 0),
    cache: Object.fromEntries(
      CACHE_KINDS.map((k) => [k, { hit: cache.get(`${k}:hit`) ?? 0, miss: cache.get(`${k}:miss`) ?? 0 }]),
    ) as Record<CacheKind, { hit: number; miss: number }>,
  };
}
