# Usage metrics — design

Date: 2026-12-17
Status: approved 2026-12-17

## Intent

Eowon is deployed at eowon.joffrey.eu and shared with a few people, so it will
see real traffic for the first time. The owner wants to see how it is used:
what people look up, whether the cache is earning its keep, and when things
break. Everything stays inside the app and its own infrastructure, with no
third-party analytics service.

## Goals

- Record, per day:
  - **Searches**: each search that returned results, counted per word.
  - **Not found**: searches krdict had no entry for, counted per word.
  - **Errors**: counted by kind (see below), from both the word search and the
    "Words with…" requests.
  - **Cache**: hits and misses of the dictionary cache.
- A password-protected **metrics page** with Day, Week and Month views and
  previous/next navigation through history. It shows plain tables: totals, the
  top 50 searched words, the top 50 not-found words, and errors by kind.

## Non-goals

- Charts (a later iteration).
- Per-user or per-visitor tracking: no IPs, no cookies, no user identifiers.
  Only counts per word and per kind are stored.
- Tracking "Words with…" clicks per character, page views, or timing.
- Alerting.

## Anti-goals

- **Metrics must never break or slow down a search.** If Redis is slow, down
  or misconfigured, searches work exactly as before. Recording is
  fire-and-forget, and its failures are logged, not shown to users.
- **Exposing other people's searches.** The metrics page is never reachable
  without the password.
- **Counting searches that didn't happen.** Prefetches or re-renders that
  aren't a person searching must not be counted.

## Constraints

- **Storage is a companion Redis instance** (owner's choice). The environment
  provides `REDIS_URL`. If it's missing, the app logs one warning at startup
  and runs with telemetry disabled. Recording becomes a no-op, and the metrics
  page says telemetry is disabled.
- **Days follow the server's default time zone** (owner's choice): UTC in
  production, local time in dev. A day key is the server-local date,
  `YYYY-MM-DD`.
- **Password**: `METRICS_PASSWORD` in the environment, checked with the
  browser's built-in login prompt (HTTP Basic auth). The username is ignored,
  and the password is compared in constant time. If `METRICS_PASSWORD` is
  unset, the metrics page responds 404 (owner picked this option, "A").
- Single app container today, but nothing in the design should break with
  more than one (Redis counters are shared and atomic).
- The existing Next.js 16 app, Node 22 image, Vitest. AGENTS.md: read the
  bundled Next docs before writing Next-specific code (the middleware file,
  route handlers, and how `searchParams` pages render).

## Approaches considered

- **A. A SQLite file in a Docker volume.** No extra container, and backup
  means copying one file. It was recommended, but it is single-container only
  and needs a volume.
- **B. A companion Redis (chosen by the owner).** Counters and rankings are
  native Redis features: sorted sets for rankings, hashes for counts. It
  stays shared and atomic if more app containers are added later. The cost
  is a second service, a client library, and the owner enabling persistence
  on that Redis.
- **C. A JSON file rewritten periodically.** It loses counts on a crash, and
  the month views would be slow. Rejected.

## Design

### What gets counted, and where

- **Search outcome:** where the search page resolves `getWordResults`. `ok`
  counts the normalized query (the same `normalizeQuery` value the page
  uses) in Searches. `not-found` counts it in Not found. `error` counts the
  error kind. The missing-API-key case counts as `config`.
- **"Words with…" errors:** in the related route's catch block, by kind.
  Successes there are not counted (non-goal).
- **Cache:** the cached dictionary gets an optional observer
  (`onLookup(kind: "word" | "related", hit: boolean)`). Hits and misses are
  stored per kind, and the page shows the totals plus the per-kind split.
  Only successful loads are cached today, so a miss that ends in an error
  still counts as a miss.
- **Error kinds:** `limit` (krdict 010), `key` (020/021), `network`, `parse`,
  `config` (no API key), `other` (any other krdict code or unexpected
  exception). These mirror the existing `errorMessage` mapping.
- **One search counts once per request.** A reload counts again, which is
  acceptable. The builder must confirm that the place where searches are
  recorded only runs for real navigations, not for link prefetches (the
  Recent searches links) or static prerendering. If the server component
  can't guarantee this, record it somewhere else that can.

### Storage layout in Redis

All keys are prefixed `eowon:m:`. Per day `D` (`YYYY-MM-DD`):

- `eowon:m:D:search`: sorted set, word → count
- `eowon:m:D:notfound`: sorted set, word → count
- `eowon:m:D:error`: hash, kind → count
- `eowon:m:D:cache`: hash with fields `word:hit`, `word:miss`,
  `related:hit`, `related:miss`

Keys never expire. History is kept indefinitely. The volume is a handful of
small keys per day.

A week or month view merges its days at read time: a sorted-set union for
the rankings, hash sums for the counts. Totals are computed from the merged
data (total searches = sum of the `search` scores). The builder chooses the
Redis commands. The official `redis` npm client is the default choice.

Writes are pipelined and fire-and-forget, with no awaiting on the request
path. Redis errors are logged, at most once a minute, so a dead Redis
doesn't flood the logs. The client reconnects on its own.

### Metrics page

- Route: `/metrics?view=day|week|month&date=YYYY-MM-DD`. Defaults: `day`,
  today. `date` is any day inside the period, and invalid values fall back to
  the defaults.
- Week: Monday to Sunday. Month: calendar month. *(Builder's call.)*
- The header has the view switch, the period label (e.g. "Dec 15 – 21, 2026"),
  and ‹ › links to the previous and next period. "Next" is hidden or disabled
  past the current period.
- Body:
  - A totals line: searches, not found, errors, cache hit rate (hits /
    (hits + misses), as a percentage with raw numbers).
  - Three tables: top 50 searches (rank, word, count), top 50 not found, and
    errors by kind. A cache table shows hits and misses per kind.
  - Empty periods say "No data".
- Words in the rankings link to `/?q=word&src=metrics` so the owner can see
  what was looked up. Searches carrying `src=metrics` are **not counted** in
  Searches or Not found (owner's choice), so checking the rankings doesn't
  inflate them. Cache hits/misses and errors from those visits still count:
  they describe the system, not interest in words. The owner's own typed
  searches count like anyone else's.
- Rendered on the server at request time (never cached or prerendered),
  `noindex`, and not linked from the public page.
- If `REDIS_URL` is set but Redis is down or slow, the page fails fast
  (a few seconds at most) and shows an error banner instead of hanging. The
  recorder doesn't let writes pile up in memory while Redis is unreachable
  (no unbounded offline queue): writes made during an outage are dropped
  and logged. *(Builder's call, confirmed by the designer.)*
- With telemetry disabled, the page shows "Telemetry is disabled (REDIS_URL
  not set)" and no tables.
- Styling matches the app: Tailwind, stone palette, dark mode.

### Deployment and docs

- The README documents `REDIS_URL` and `METRICS_PASSWORD`. It notes that
  Redis should run with persistence (AOF or RDB) on a volume or the history
  is lost, and gives a docker-compose example of the app plus `redis:7-alpine`
  with `--appendonly yes` and a volume.
- `.env.example` gains both variables, commented.
- The Dockerfile is unchanged, since both values are runtime environment.

### Tests

- The pure date helpers: day key in local time, week (Monday start) and month
  ranges, previous/next period, and parsing of the `view` and `date` params,
  with fallbacks.
- Recording maps outcomes to the right keys and fields, using a fake Redis or
  an in-memory store behind the same interface. Telemetry disabled means
  recording is a no-op and doesn't throw.
- Reading merges days correctly: a week where the same word appears on
  several days sums its counts, top 50 is cut and ordered, and errors and
  cache fields are summed.
- Error-kind mapping from `KrdictError` codes and unknown exceptions.
- The cache observer fires a hit and a miss correctly.
- Auth: no or wrong password gets 401 with `WWW-Authenticate`, the right
  password passes, and an unset `METRICS_PASSWORD` gets 404.
- A Redis failure during recording doesn't fail a search.

## Left to the builder

- The Redis client library and exact commands. The module layout, as long
  as the metrics code stays server-only and out of client bundles.
- Where Basic auth is enforced (Next's request middleware file or the page
  itself). Check the Next 16 docs.
- How the page looks within the constraints above.
- Whether to test the Redis implementation against a real Redis (if one is
  available locally) or only through a fake.
