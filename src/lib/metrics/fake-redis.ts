import type { RedisLike } from "./store";

/** In-memory stand-in for the few Redis commands the metrics store uses (tests only). */
export function fakeRedis(): RedisLike & { data: Map<string, Map<string, number>> } {
  const data = new Map<string, Map<string, number>>();
  const bucket = (key: string) => data.get(key) ?? data.set(key, new Map()).get(key)!;
  return {
    data,
    async zIncrBy(key, by, member) {
      const b = bucket(key);
      b.set(member, (b.get(member) ?? 0) + by);
      return b.get(member);
    },
    async hIncrBy(key, field, by) {
      const b = bucket(key);
      b.set(field, (b.get(field) ?? 0) + by);
      return b.get(field);
    },
    async zRangeWithScores(key) {
      return [...(data.get(key) ?? [])].map(([value, score]) => ({ value, score })).sort((a, b) => a.score - b.score);
    },
    async hGetAll(key) {
      return Object.fromEntries([...(data.get(key) ?? [])].map(([k, v]) => [k, String(v)]));
    },
  };
}
