# Usage Metrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Count searches, not-found words, errors and cache hits/misses per day in Redis, and show them on a password-protected `/metrics` page with day/week/month views and history navigation.

**Architecture:** Pure modules for dates and report merging, plus a thin Redis store behind a narrow client interface. A server-only recorder singleton is built from `REDIS_URL`: it is a no-op when that's unset, and fire-and-forget otherwise. The app calls the recorder from the cache observer, the search page (through `after()`) and the related route. `src/proxy.ts` enforces Basic auth on `/metrics`, and the page re-checks it.

**Tech Stack:** Next.js 16 (App Router, cacheComponents, `proxy.ts`, `after`), React 19, Tailwind 4, Vitest, `redis` npm client (v6).

**Spec:** `docs/superpowers/specs/2026-12-17-usage-metrics-design.md`

## Global Constraints

- Keys are prefixed `eowon:m:`. Per day `D`: `eowon:m:D:search` (zset), `eowon:m:D:notfound` (zset), `eowon:m:D:error` (hash), `eowon:m:D:cache` (hash with fields `word:hit`, `word:miss`, `related:hit`, `related:miss`). Keys never expire.
- A day key is the server-local date `YYYY-MM-DD`. Weeks run Monday to Sunday. Months are calendar months.
- Error kinds: `limit` (010), `key` (020/021), `network`, `parse`, `config`, `other`.
- Rankings show the top 50.
- `REDIS_URL` unset: log one warning, record nothing, and the page shows "Telemetry is disabled (REDIS_URL not set)".
- `METRICS_PASSWORD` unset means `/metrics` is a 404. A missing or wrong password gets a 401 with `WWW-Authenticate: Basic realm="Eowon metrics"`. The username is ignored, and the password is compared in constant time.
- Recording never awaits on the request path, never throws into it, and never queues writes without limit while Redis is down. Recording errors are logged at most once a minute.
- Reading fails fast: 3 seconds at most, then an error banner.
- Searches carrying `src=metrics` are not counted in search or notfound. Cache hits/misses and errors from those visits still count.
- No IPs, cookies or identifiers are stored. Metrics code is server-only (`import "server-only"`), except `auth.ts`, which `proxy.ts` imports.
- AGENTS.md: read the bundled Next docs before Next-specific code (`node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`, `functions/after.md`, `functions/connection.md`).

## Review Focus

1. **A prefetch or prerender counting a search.** Hovering or scrolling to the Recent-search links must not increment anything (Task 6 browser check, with a prod build).
2. **Redis down or unreachable at startup.** Searches stay as fast as before, the metrics page shows an error banner within ~3 s, and memory doesn't grow (Task 3 tests: offline queue disabled, read timeout).
3. **A week spanning months or years** (Dec 29, 2026 – Jan 4, 2027): labels and prev/next are correct (Task 1 test).
4. **Junk queries:** very long or odd input isn't stored as a ranking word. Queries over 50 code points are skipped (Task 2 test).
5. **Auth edge cases:** a malformed `Authorization` header, a password containing `:`, and an empty password env var (treated as unset) (Task 5 tests).

---

Work on branch `feat/metrics` cut from `main`.

### Task 1: Dates and periods

**Files:** Create `src/lib/metrics/dates.ts`, `src/lib/metrics/dates.test.ts`

**Interfaces — Produces:**
```ts
export type View = "day" | "week" | "month";
export type Period = { view: View; anchor: string; days: string[]; label: string; prev: string; next: string | null };
export function dayKey(d: Date): string;                       // server-local YYYY-MM-DD
export function parsePeriod(view: string | undefined, date: string | undefined, now: Date): Period;
```
`anchor` is the period's first day. `prev` and `next` are the anchors of the neighboring periods. `next` is `null` when the next period starts after `dayKey(now)`. An invalid view falls back to `day`. An invalid or impossible date (`2026-02-30`, `abc`) falls back to today. Labels use `en-US`: day `Wed, Dec 17, 2026`; week `Dec 15 – 21, 2026`, `Dec 29, 2026 – Jan 4, 2027` or `Nov 30 – Dec 6, 2026`; month `December 2026`.

- [ ] **Step 1: Failing tests:**
  - `dayKey(new Date(2026, 11, 7, 23, 59))` is `"2026-12-07"` (local time).
  - The week containing Wed 2026-12-17 has days `2026-12-15` to `2026-12-21`, label `Dec 15 – 21, 2026`, prev `2026-12-08`, and next `null` when now is 2026-12-17.
  - The week across years, 2027-01-01, has anchor `2026-12-29` and label `Dec 29, 2026 – Jan 4, 2027`.
  - Month `2026-02-10` has 28 days, anchor `2026-02-01`, prev `2026-01-01`, next `2026-03-01` when now is 2026-12-17.
  - Day `2026-12-16` with now 2026-12-17 has next `2026-12-17`. Day `2026-12-17` has next `null`.
  - Fallbacks: `parsePeriod("year", "2026-02-30", now)` gives a day view of today.
- [ ] **Step 2:** `npx vitest run src/lib/metrics/dates.test.ts`. Expect FAIL (module missing).
- [ ] **Step 3:** Implement with local-time `Date` arithmetic (construct with `new Date(y, m, d)`, never parse ISO strings as UTC).
- [ ] **Step 4:** Run again. Expect PASS.
- [ ] **Step 5:** Commit `feat(metrics): day keys and day/week/month periods`.

### Task 2: Events, error kinds, report merging

**Files:** Create `src/lib/metrics/events.ts`, `src/lib/metrics/report.ts`, and their tests.

**Interfaces — Produces:**
```ts
// events.ts
export type ErrorKind = "limit" | "key" | "network" | "parse" | "config" | "other";
export type CacheKind = "word" | "related";
export type MetricEvent =
  | { type: "search"; word: string } | { type: "notfound"; word: string }
  | { type: "error"; kind: ErrorKind } | { type: "cache"; kind: CacheKind; hit: boolean };
export function errorKind(err: unknown): ErrorKind;   // KrdictError codes 010/020/021/network/parse; else other
export function searchEvents(result: WordResult, q: string, src: string | undefined): MetricEvent[];
// report.ts
export type RawDay = { search: Record<string, number>; notfound: Record<string, number>; error: Record<string, number>; cache: Record<string, number> };
export type Ranked = { word: string; count: number }[];
export type Report = { searches: number; notFound: number; topSearches: Ranked; topNotFound: Ranked;
  errors: Record<ErrorKind, number>; errorTotal: number;
  cache: Record<CacheKind, { hit: number; miss: number }>; };
export function summarize(days: RawDay[], topN?: number): Report;   // topN default 50
```
`searchEvents` turns ok into search, not-found into notfound, and error into `{error, errorKind(…)}`. It returns `[]` for search and notfound when `src === "metrics"` (errors are still returned) or when `q` is longer than 50 code points. `WordResult` doesn't carry the original error today: add an `error: unknown` field to the `status: "error"` variant in `service.ts` and set it in `getWordResults`. `summarize` sums across days. Rankings sort by count descending, then word ascending, and are cut to `topN`. Unknown error or cache fields are ignored.

- [ ] **Step 1: Failing tests:**
  - errorKind: `new KrdictError("010")` → limit, `"021"` → key, `"network"`, `"parse"`, `"999"` → other, `new Error()` → other.
  - searchEvents: ok → `[{type:"search", word:"발전"}]`. With `src="metrics"` → `[]`, but an error with `src="metrics"` still gives one error event. A 51-code-point q → `[]`.
  - summarize: two days where 발전 has 2 and 3 gives `topSearches[0] = {word:"발전", count:5}` and `searches` is the sum of all search scores. Ties order by word. 60 words get cut to 50 (`topN`). Cache fields `word:hit` are summed into `cache.word.hit`. An empty list gives zeros and empty rankings.
  - getWordResults: an error result carries `error` (an existing service test extended).
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expect all PASS.
- [ ] **Step 5:** Commit `feat(metrics): events, error kinds and report merging`.

### Task 3: Redis store and recorder

**Files:** Create `src/lib/metrics/store.ts` (Redis store over a narrow client), `src/lib/metrics/recorder.ts` (server-only singleton), and tests. `npm install redis`.

**Interfaces — Produces:**
```ts
// store.ts
export interface RedisLike {                         // the subset of node-redis used; a fake implements it in tests
  zIncrBy(key: string, by: number, member: string): Promise<unknown>;
  hIncrBy(key: string, field: string, by: number): Promise<unknown>;
  zRangeWithScores(key: string, start: number, stop: number): Promise<{ value: string; score: number }[]>;
  hGetAll(key: string): Promise<Record<string, string>>;
}
export function recordEvent(client: RedisLike, day: string, e: MetricEvent): Promise<unknown>;
export function readDays(client: RedisLike, days: string[]): Promise<RawDay[]>;
// recorder.ts  (import "server-only")
export type Telemetry = { record(e: MetricEvent): void; report(days: string[]): Promise<Report> } | null;
export function getTelemetry(): Telemetry;           // null when REDIS_URL unset (warns once)
export function createTelemetry(client: RedisLike, opts?: { now?: () => Date; log?: (msg: string, err: unknown) => void; timeoutMs?: number }): NonNullable<Telemetry>;
```
`getTelemetry` creates the client lazily with `createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 3000 } })`. It calls `connect()` once without awaiting it on the request path, and attaches an `error` listener that goes through the throttled log (without one, node-redis crashes the process). `record` computes `dayKey(now())`, calls `recordEvent`, and catches rejections (including synchronous throws) into the throttled log, at most once per 60 s. `report` races `readDays` + `summarize` against `timeoutMs` (default 3000) and rejects with `Error("metrics read timed out")`.

- [ ] **Step 1: Failing tests** (`store.test.ts` with an in-memory `RedisLike` fake; `recorder.test.ts` with `createTelemetry`):
  - recordEvent: search → `zIncrBy("eowon:m:2026-12-17:search", 1, "발전")`, notfound similarly, error → `hIncrBy("eowon:m:2026-12-17:error", "limit", 1)`, cache → `hIncrBy(...:cache, "related:miss", 1)`.
  - readDays → summarize round trip: two days of recorded events give the expected Report.
  - record does not throw and returns void when the client rejects. Two failures within 60 s log once, and a third after 61 s (fake `now`) logs again.
  - report rejects with "metrics read timed out" when `zRangeWithScores` never resolves (`timeoutMs: 20`).
  - getTelemetry with `REDIS_URL` unset returns null and warns once across two calls (`vi.stubEnv`, spy on `console.warn`, reset the module between tests).
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit -p .`. Expect PASS and clean.
- [ ] **Step 5:** Commit `feat(metrics): redis store and fire-and-forget recorder`.

### Task 4: Instrument the app

**Files:** Modify `src/lib/krdict/cached.ts` (+ test), `src/lib/dictionary.ts`, `src/app/page.tsx`, `src/app/api/related/route.ts`.

**Interfaces — Consumes:** `getTelemetry`, `searchEvents`, `errorKind`. **Produces:** an `onLookup?: (kind: CacheKind, hit: boolean) => void` option on `createCachedDictionary`.

- [ ] **Step 1: Failing test** in `cached.test.ts`: the first `lookupWord("a")` calls `onLookup("word", false)`, the second calls `onLookup("word", true)`, an expired entry is a miss, and `wordsWithHanja` reports `"related"`. A failing load still reported its miss.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement the observer (called before `load()` on a miss). Then wire it up:
  - `dictionary.ts` passes `onLookup: (kind, hit) => getTelemetry()?.record({ type: "cache", kind, hit })`.
  - In `page.tsx`, `Results` reads `src` from searchParams and passes it to `Lookup`. `Lookup` calls `after(() => searchEvents(result, q, src).forEach(e => getTelemetry()?.record(e)))`. The missing-key branch records `{type:"error", kind:"config"}` through `after`.
  - The related route's catch records `{type:"error", kind: errorKind(err)}`. A `getDictionary()` throw there counts as `config`: move it inside the try, check `KRDICT_API_KEY` first, or map that specific error.
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit -p .`, `npm run lint`. Expect PASS and clean.
- [ ] **Step 5:** Commit `feat(metrics): record searches, errors and cache hits`.

### Task 5: Password gate

**Files:** Create `src/lib/metrics/auth.ts` (+ test) and `src/proxy.ts`.

**Interfaces — Produces:** `checkMetricsAuth(authorization: string | null, password: string | undefined): Promise<"ok" | "unauthorized" | "disabled">`. It's pure apart from Web Crypto, so it runs in the proxy and in the page. Compare SHA-256 digests of the supplied and expected passwords with a constant-time loop. An empty `password` counts as disabled. The header is `Basic base64(user:pass)`: split on the first `:`, and anything malformed is unauthorized.

- [ ] **Step 1: Failing tests:** an undefined or `""` password → disabled. A null header → unauthorized. `Basic ` + base64(`anyone:s3cret`) with password `s3cret` → ok. A wrong password → unauthorized. Password `a:b` sent as `u:a:b` → ok. `Bearer x` or invalid base64 → unauthorized.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement `auth.ts`, then `src/proxy.ts`, with `matcher: ["/metrics"]`:
  - disabled: `new NextResponse(null, { status: 404 })`;
  - unauthorized: a 401 with `WWW-Authenticate: Basic realm="Eowon metrics", charset="UTF-8"`;
  - ok: `NextResponse.next()`.
- [ ] **Step 4:** `npm test`, tsc, lint. Expect PASS and clean.
- [ ] **Step 5:** Commit `feat(metrics): basic-auth gate for /metrics`.

### Task 6: Metrics page, docs, verification

**Files:** Create `src/app/metrics/page.tsx`. Modify `README.md` and `.env.example`.

**Interfaces — Consumes:** `parsePeriod`, `getTelemetry().report`, `checkMetricsAuth`, `Report`.

- [ ] **Step 1:** Build the page:
  - `export const metadata = { robots: { index: false, follow: false } }`.
  - It renders inside `Suspense` like `/`, awaiting `searchParams` and `headers()`.
  - It re-checks `checkMetricsAuth(headers().get("authorization"), process.env.METRICS_PASSWORD)` and calls `notFound()` unless the result is ok (defense in depth).
  - Header: `Metrics`, the view switch links (`?view=…&date=<anchor>`), ‹ to `prev`, and › to `next` (disabled text when `null`), plus the period label.
  - With telemetry null, the page shows "Telemetry is disabled (REDIS_URL not set)".
  - If `report` rejects, an error banner reads "Couldn't read metrics from Redis."
  - Otherwise:
    - totals line: `Searches N · Not found N · Errors N · Cache hit rate P% (hits/total)` (`—` when the total is 0);
    - tables: Top searches (rank, word linked to `/?q=<word>&src=metrics`, count), Not found (same links), Errors by kind (all six kinds, zeros included), Cache (rows word/related/total, columns hits/misses/rate);
    - an empty ranking shows "No data".
  - Styling: stone palette with dark mode, like the cards.
- [ ] **Step 2:** README: a "Metrics" section covering `REDIS_URL`, `METRICS_PASSWORD`, the persistence warning, and this compose example. `.env.example`: both variables, commented.
  ```yaml
  services:
    eowon:
      image: eowon
      environment: { KRDICT_API_KEY: "...", REDIS_URL: "redis://redis:6379", METRICS_PASSWORD: "..." }
      ports: ["8441:8441"]
      depends_on: [redis]
    redis:
      image: redis:7-alpine
      command: ["redis-server", "--appendonly", "yes"]
      volumes: ["redis-data:/data"]
  volumes: { redis-data: {} }
  ```
- [ ] **Step 3:** `npm test`, tsc, lint, and `npm run build`. Expect all clean, with `/metrics` listed as dynamic.
- [ ] **Step 4: Browser check** (dev server on 3000, or the standalone build on 3001 if needed):
  - Without `METRICS_PASSWORD`: `/metrics` is a 404.
  - With it set: a wrong password gets 401, the right one shows the "Telemetry is disabled" message when `REDIS_URL` is unset.
  - With a real `REDIS_URL` (ask the owner for a dev Redis URL. If none, record "unverified against real Redis" in the ledger and the final message):
    - search 발전 twice and 없는말 once, open a "Words with" panel, then reload `/metrics`: Searches 2 (발전), Not found 1, Cache shows hits and misses;
    - hover over the Recent links without clicking, and confirm the counts don't change (prod build, so prefetch behaves as in production);
    - click a ranked word, and confirm Searches doesn't change;
    - check Week and Month, and ‹ › navigation.
- [ ] **Step 5:** Commit `feat(metrics): metrics page and docs`.
