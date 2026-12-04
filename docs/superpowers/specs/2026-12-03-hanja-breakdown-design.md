# Eowon: Sino-Korean word breakdown — design

Date: 2026-12-03
Status: approved 2026-12-03

## Intent

A personal web app for learning Korean vocabulary. You type a Korean word of
Chinese origin (한자어) and it shows the Hanja behind it, with an English
meaning for each character. The point is memorization: knowing that 발전,
발달 and 발명 all share 發 helps group them in your head and keep them.
The app supports that in two ways. It breaks one word into its characters,
and it lets you go from a character to other words that use it.

It's for one person (the owner), learning Korean, mostly at a desk, with
mobile and self-hosting possible later.

## Goals

- Look up a Korean word and see its Hanja, with each character's Korean sound
  and English meaning.
- When one spelling matches several words (수도 → 首都 / 水道 / 修道), show all
  of them and never guess.
- Click a character to see other words that use it, with "View more" paging.
- Click a related word to look it up.
- Keep a local search history.

## Non-goals (this iteration)

- Accounts, sync across devices, any server-side storage.
- "Words I know" vs "new words" (planned later, not designed for now beyond not
  blocking it).
- AI-written character meanings (approach B below, possible later).
- A page for each character, stroke order, Korean-language or Chinese meanings.
- Offline use, a native mobile app.

## Anti-goals (a failure even if it technically works)

- Showing the wrong Hanja for a word with total confidence, e.g. picking one
  homograph silently or misaligning characters and syllables. A memory aid
  that teaches wrong links does harm.
- The krdict API key reaching the browser.
- Feeling slow enough that following links stops being fun.

## Decisions from review

- **Coverage:** krdict only for now (about 50,000 learner entries, so rarer
  compounds will be missing). Keep the dictionary-access code behind a small
  interface so a second source (우리말샘 / 표준국어대사전) can be added later if
  the gaps bother the owner.
- **Exposure:** assume self-hosting on a home network only. No auth or rate
  limiting in the app. The README notes that a public instance should sit behind
  a password at the reverse proxy, because the krdict daily quota would
  otherwise be open to anyone.

## Constraints

- Data source for words: the 국립국어원 한국어기초사전 (krdict) Open API, with the
  owner's existing key. Docs: https://krdict.korean.go.kr/eng/openApi/openApiInfo
  - Search: `GET https://krdict.korean.go.kr/api/search`, XML response.
  - Each result has an optional `origin` field (원어), e.g. 學校 for 학교.
  - Search by Hanja: `advanced=y&target=4&method=include&q=<hanja>` (target 4 =
    원어). From the docs only, **not yet tested with the real key**; see the
    first plan step.
  - English translations: `translated=y&trans_lang=1`.
  - Limit: 50,000 calls a day, far above single-user needs.
- Data source for character meanings: the Unicode **Unihan** database
  (`kDefinition` for English, `kHangul` for the Korean sound), reduced to
  characters that have a Korean reading and shipped with the app as a static
  JSON file. Unicode license; keep its notice in the repo.
- Stack: Next.js (App Router, TypeScript). krdict is only called from server
  code (route handlers or server actions); the key comes from the
  `KRDICT_API_KEY` environment variable and is never sent to the client.
- Must build into a Docker image for self-hosting (Next.js `output:
  "standalone"`, multi-stage Dockerfile, key passed at runtime as an env var,
  not baked into the image).

## Approaches considered

All three use Next.js with a server-side proxy to krdict. They differ in where
the per-character English meaning comes from, since krdict doesn't provide it.

- **A. Bundled Unihan data (chosen).** Instant, free, deterministic, and krdict
  is the only external dependency. The glosses are terse and Chinese-leaning
  (發 = "issue; dispatch, send out; emit") and sometimes miss the Korean sense.
- **B. An AI model writes the character glosses.** These would fit Korean
  better, but it means a second key, a cost per lookup, latency, and occasional
  confident errors, which is bad for a memorization tool. Kept as a possible
  later layer on top of A.
- **C. Download the dictionary and run locally.** No limits and works offline,
  but krdict doesn't appear to offer a full download, and it's too heavy for a
  personal tool.

The owner picked A. Hosting: run locally first, with a Dockerfile so the owner
can build an image and self-host later.

## How it works

### Search and homographs

1. The user submits a word. The query lives in the URL (`/?q=발전`) so
   back/forward and reloads work. *(Builder's call, recorded here.)*
2. The server queries krdict for exact headword matches, with English
   translations.
3. Each matching entry with an `origin` containing Hanja gets a card: headword,
   Hanja, part of speech, and krdict's English gloss (first sense, or first one
   or two senses, builder's call).
4. Several matches mean several cards, in krdict's order. No guessing.
5. Matches with no Hanja origin (native words, loanwords) get a short "no Hanja
   origin" card, so a non-result is visibly different from "not found".
6. No matches at all: a plain "not found" message.

### Character breakdown

Line up the `origin` string with the Hangul headword character by character:

- Strip separators krdict may put in `origin` (spaces, `^`, `-`, etc.; the
  builder should check real responses).
- Each Hanja character pairs with the next Hangul syllable of the headword.
- Hangul in the origin (e.g. 工夫하다 for 공부하다) is native and shows as
  plain, non-clickable text.
- The sound shown is the syllable **as it appears in the word**. Where the
  Unihan reading differs because of the initial-sound rule (女 녀 → 여 in
  여자), also show the dictionary reading (e.g. "여 (녀)").
- If the two can't be lined up confidently (lengths don't match after
  stripping, or a syllable doesn't match any of the character's `kHangul`
  readings once the initial-sound rule is allowed for), show the Hanja string
  as a whole without per-character pairing, rather than risk a wrong pairing.
  (Anti-goal above.)
- Each character tile shows the Hanja, the Korean sound, and the Unihan English
  meaning (cut to a readable length, e.g. the first two or three
  `;`-separated parts, builder's call). A character missing from Unihan still
  shows, with no meaning.

### Related words

- Clicking a character tile opens "Words with 發" under the card.
- Server: krdict advanced search on `origin` (`target=4`, `method=include`,
  `q=發`), 20 per page, most common first (`sort=popular`) if that works with
  advanced search; otherwise dictionary order.
- Results are filtered on the server so the clicked Hanja really appears in
  each result's `origin`, and the current word is excluded.
- Each row shows headword, Hanja, and short English gloss. Clicking it looks up
  that word (updates the URL).
- **View more** loads the next 20 and is hidden when krdict's `total` says
  there's nothing left. Paging uses krdict's `start` parameter; the builder
  must check whether `start` is a page number or a result offset.
- Only one related-words panel is open at a time. *(Builder's call.)*

### History

- `localStorage`, last 50 distinct searches, newest first; searching again moves
  an entry to the top.
- Shown as a clickable "Recent" row/list near the search box, with a "clear"
  control.
- Only successful searches (at least one result) are recorded. *(Builder's
  call.)*

### Server and caching

- Server code wraps krdict: builds requests, parses XML, and returns typed JSON
  to the UI. The UI never sees krdict's raw format or the key.
- Cache krdict responses on the server (e.g. Next.js fetch cache, about 1 day),
  since the dictionary rarely changes.
- krdict errors (bad key, daily limit, timeout) show a clear message in the UI
  and are logged on the server.

### Unihan data

- A script (committed) downloads a pinned Unihan release and writes
  `data/hanja.json`: `{ "發": { "ko": ["발"], "en": "issue; dispatch, send out; emit" }, … }`,
  limited to characters with `kHangul`.
- The generated file is committed so builds don't depend on the network.

### Docker

- Multi-stage Dockerfile on Next.js standalone output; runs as non-root;
  `KRDICT_API_KEY` supplied at `docker run`. Short README section on build and
  run.

## Testing

- Unit tests for the parts most likely to be quietly wrong: origin/headword
  alignment (pure Sino-Korean, hybrid like 공부하다, initial-sound rule,
  mismatches that must fall back), krdict XML parsing (from recorded fixture
  responses), and related-word filtering.
- No live krdict calls in tests.

## Layout

One page, top to bottom. The owner agreed to this sketch:

```
┌────────────────────────────────────────┐
│ [ 발전            ] (Search)            │
│ Recent: 발전 · 학교 · 수도              │
├────────────────────────────────────────┤
│ 발전 發展 — development, growth         │
│   ┌─────┐  ┌─────┐                      │
│   │ 發  │  │ 展  │                      │
│   │ 발  │  │ 전  │                      │
│   │issue│  │unfold│                     │
│   └─────┘  └─────┘                      │
├────────────────────────────────────────┤
│ Words with 發:                          │
│   발달 發達 — development, progress     │
│   발명 發明 — invention                 │
│   발생 發生 — occurrence                │
│   [View more]                           │
└────────────────────────────────────────┘
```

With several homograph cards, the related-words panel opens directly under
the card whose character was clicked. The selected tile is highlighted.
Density and styling are the builder's call. It should be readable on a phone
width but is designed for desktop.

## Left to the builder

- UI library and styling, within the layout above.
- XML parser, test framework, project layout.
- Exact gloss trimming, loading states, mobile layout details.

## First plan step: verify krdict behaviour

Before building on these assumptions, call the real API with the owner's key
and record fixtures for: 학교 (simple), 수도 (homographs), 공부하다 (hybrid),
여자 (initial-sound rule), a native word, and an advanced `target=4` search for
發 (paging, `total`, `sort=popular`, the `origin` format).

The owner supplies the key in `.env.local` (git-ignored) for this step. The
recorded fixtures must not contain the key.

**Fallback if Hanja search doesn't work** (`target=4` returns nothing useful
or can't be paged): search headwords that contain the character's Korean
sound (e.g. `q=발`, `method=include`), then filter on the server to entries
whose `origin` contains 發. Same API, same UI. Paging becomes "fetch krdict
pages until 20 filtered matches or no more results". *(Builder's call.)* If
neither approach gives usable results, stop and go back to the owner before
building related words. Don't add another dictionary without asking.
