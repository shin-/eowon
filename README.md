# Eowon 語源

A small personal web app for learning Sino-Korean vocabulary. Type a Korean word and it shows the Hanja behind it, with the Korean sound and English meaning of each character. Click a character to see other words that use it, so 발전, 발달 and 발명 end up connected through 發.

- Word data: the 국립국어원 [한국어기초사전 Open API](https://krdict.korean.go.kr/eng/openApi/openApiInfo) (krdict). This is a learners' dictionary of about 50,000 entries, so rarer compounds may be missing.
- Character meanings: the Unicode [Unihan](https://www.unicode.org/charts/unihan.html) database, bundled as `data/hanja.json`. See `LICENSE-UNICODE.txt`.
- Hanja of the day: `data/daily.json`, generated from krdict and the Unihan list of characters taught in Korean schools. Its words and translations come from the 국립국어원 한국어기초사전 and, like the original, that file is shared under [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/). A few explicit words are left out and three translations corrected; both lists are in `src/lib/daily/curated.ts`.
- Daily game at `/play`: two rounds a day, each asking for a Korean word from one of its Hanja and its meaning, in four attempts with growing hints. Its puzzles are in `data/play.json`, from the same source and under the same license as the Hanja of the day. Guesses are checked on the server; progress is kept in the browser, and only daily totals are counted (see [Usage metrics](#usage-metrics)). Answers dated more than one day from the server's date are refused, so the server's clock must be right.
- Search history is kept in your browser's `localStorage` only.

## Setup

Requires Node.js 22 or later and a krdict API key.

```sh
cp .env.example .env.local   # then fill in KRDICT_API_KEY
npm install
npm run dev                  # http://localhost:3000
```

The key is only used on the server and never sent to the browser.

## Tests

```sh
npm test
```

Tests use recorded krdict responses in `src/lib/krdict/__fixtures__/` and never call the live API. To re-record them (needs the key in `.env.local`):

```sh
npx tsx --env-file=.env.local scripts/record-fixtures.mts
```

## Regenerating the character data

`data/hanja.json` is generated from a pinned Unihan release (see `VERSION` in the script) and committed:

```sh
npx tsx scripts/build-hanja.mts
```

## Regenerating the Hanja of the day

`data/daily.json` is generated and committed, so the home page makes no krdict calls. To rebuild it:

```sh
npx tsx scripts/build-daily.mts
```

This reads krdict's full dictionary export rather than its API, which stops answering after a few dozen requests in a row. The first run downloads the export (386 MB) from a [GitHub copy](https://github.com/spellcheck-ko/korean-dict-nikl) of the official download, pinned to one version, into `node_modules/.cache/krdict-export`. Words are ordered by krdict's learner level (beginner, intermediate, advanced), then by how often they appear in the dictionary's own example sentences. The page changes at midnight in the visitor's own time zone. Rebuilding the file can change which day shows which character.

## Regenerating the daily game

```sh
npx tsx scripts/build-play.mts
```

This rebuilds `data/play.json` from the same export. Round 1 uses beginner and intermediate words, round 2 advanced words that appear at least 11 times in the example sentences. The rules are in `src/lib/play/puzzles.ts`, and the hand-picked prompts and left-out words in `src/lib/play/prompts.ts`. Rebuilding changes which day gets which word: anyone in the middle of a round starts it again with the new one.

## Self-hosting with Docker

```sh
docker build -t eowon .
docker run -d --name eowon -p 8441:8441 -e KRDICT_API_KEY=your-key eowon
```

The key is passed at run time and is not baked into the image.

**This app is meant for a home network.** It has no login. If you expose it to the internet, anyone who finds it can use up your krdict daily quota (50,000 calls) through it, even though they can't see the key. Put it behind a password at your reverse proxy (for example basic auth in Caddy, nginx or Traefik).

## Usage metrics

Eowon can count usage in a companion Redis: the most searched words, words krdict had no entry for, errors by kind, dictionary cache hits and misses, and the daily game: plays, perfect games, and how each round ended. It stores only daily counts. No IPs, cookies or visitor identifiers. The numbers are on `/metrics`, with day, week and month views and history navigation. Days follow the server's time zone, except for the daily game, which is counted under the player's own date.

| Variable | Effect |
| --- | --- |
| `REDIS_URL` | Redis connection string, e.g. `redis://redis:6379`. Unset: metrics are off (one warning in the logs) and the app works as before. |
| `METRICS_PASSWORD` | Password for `/metrics` (the browser's login prompt; any username). Unset: `/metrics` is a 404. |

Searches are never slowed or broken by metrics: counts are written after the response, and if Redis is down they are dropped and logged at most once a minute. Opening a word from the metrics page doesn't count as a search.

**Turn on Redis persistence.** By default Redis keeps data only in memory, so a restart loses the history. For example, with Docker Compose:

```yaml
services:
  eowon:
    image: eowon
    environment:
      KRDICT_API_KEY: your-key
      REDIS_URL: redis://redis:6379
      METRICS_PASSWORD: choose-a-password
    ports: ["8441:8441"]
    depends_on: [redis]
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    volumes: ["redis-data:/data"]
volumes:
  redis-data: {}
```
