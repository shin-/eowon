# Eowon 語源

A small personal web app for learning Sino-Korean vocabulary. Type a Korean word and it shows the Hanja behind it, with the Korean sound and English meaning of each character. Click a character to see other words that use it, so 발전, 발달 and 발명 end up connected through 發.

- Word data: the 국립국어원 [한국어기초사전 Open API](https://krdict.korean.go.kr/eng/openApi/openApiInfo) (krdict). This is a learners' dictionary of about 50,000 entries, so rarer compounds may be missing.
- Character meanings: the Unicode [Unihan](https://www.unicode.org/charts/unihan.html) database, bundled as `data/hanja.json`. See `LICENSE-UNICODE.txt`.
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

## Self-hosting with Docker

```sh
docker build -t eowon .
docker run -d --name eowon -p 3000:3000 -e KRDICT_API_KEY=your-key eowon
```

The key is passed at run time and is not baked into the image.

**This app is meant for a home network.** It has no login. If you expose it to the internet, anyone who finds it can use up your krdict daily quota (50,000 calls) through it, even though they can't see the key. Put it behind a password at your reverse proxy (for example basic auth in Caddy, nginx or Traefik).
