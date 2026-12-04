# Eowon (Sino-Korean word breakdown) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-page Next.js app where you type a Korean word, see its Hanja broken into characters with Korean sound and English meaning, click a character to browse other words that use it, and keep a local search history.

**Architecture:** The page is an async server component that reads `?q=` and calls a server-only service. The service combines the krdict client (XML → typed entries, behind a `Dictionary` interface) and a pure alignment module that pairs Hanja with Hangul syllables using bundled Unihan data. Related words are served by one route handler, so "View more" can page from the client. History is client-only `localStorage`.

**Tech Stack:** Next.js (latest, App Router, TypeScript, Tailwind via `create-next-app`), Vitest (+ jsdom for the history test), `fast-xml-parser`, `tsx` for scripts. Node 26 / npm 11 locally. No Docker installed locally.

**Spec:** `docs/superpowers/specs/2026-12-03-hanja-breakdown-design.md`

## Global Constraints

- krdict is called only from server code. Key comes from `KRDICT_API_KEY` and must never appear in client bundles, fixtures, logs or git.
- krdict base URL: `https://krdict.korean.go.kr/api/search`. English translations: `translated=y&trans_lang=1`.
- Hanja search: `advanced=y&target=4&method=include&q=<hanja>`. Fallback (only if Task 2 finds target=4 unusable): `q=<sound>&method=include` on headwords, filtered by origin.
- Related words: 20 per page, `sort=popular` if it works with advanced search, else dictionary order. Server filters so the clicked Hanja is in each result's `origin` and the current entry is excluded.
- Never guess between homographs: every matching entry gets its own card.
- If alignment isn't confident, show the Hanja as one piece (no per-character tiles).
- History: `localStorage` key `eowon:history`, max 50 distinct entries, newest first, only successful searches, with a clear control.
- krdict responses cached server-side for about 1 day (`next: { revalidate: 86400 }`).
- Unihan: pinned release, only characters with `kHangul`, generated `data/hanja.json` committed, Unicode license notice kept in repo.
- Docker: `output: "standalone"`, multi-stage, non-root, key supplied at `docker run`.
- No auth or rate limiting. The README says a public instance should be behind a reverse-proxy password.
- No live krdict calls in tests.

## Review Focus

1. **Empty or whitespace query, or one with surrounding spaces:** trim it. If empty, show the empty start state with no krdict call. (Task 7 test)
2. **Query that isn't a Korean word** (English, Hanja, typo): show "not found" without crashing. (Task 6 test)
3. **krdict failure** (bad key `020`, daily limit `010`, timeout, non-XML body): the word page shows a readable error, the related panel shows an inline error with a retry, and nothing crashes. (Task 4 + Task 6 tests)
4. **Homographs in related lists** (two 발전 entries, or the current word showing up): exclude by entry id (`target_code`), not by spelling, so a different homograph still appears. (Task 6 test)
5. **Corrupt or unavailable `localStorage`** (bad JSON, private mode throwing): history reads as empty and writes fail silently. (Task 8 test)

---

## File Structure

```
src/
  lib/
    krdict/
      types.ts          DictEntry, SearchPage, RelatedPage, Dictionary, KrdictError
      parse.ts          parseSearchResponse(xml) -> SearchPage
      client.ts         createKrdictDictionary(apiKey) -> Dictionary   (server-only)
      __fixtures__/*.xml  recorded responses (key scrubbed)
    hanja/
      data.ts           lookupHanja(char), shortGloss(en)
      unihan.ts         parseUnihanReadings(text) -> HanjaTable  (used by build script)
    breakdown/
      align.ts          alignWord(word, origin) -> Breakdown, matchesReading()
    service.ts          getWordResults(dict, q), getRelated(dict, params)   (server-only)
    history.ts          getHistory/addToHistory/clearHistory
  app/
    page.tsx            server component: reads ?q, renders results
    api/related/route.ts
    components/         SearchBox, RecentSearches, RecordSearch, WordCards, CharacterTile, RelatedPanel
scripts/
  record-fixtures.ts
  build-hanja.ts
data/hanja.json
Dockerfile, .dockerignore, README.md, LICENSE-UNICODE.txt
```

---

### Task 1: Repo and project scaffold

**Files:**
- Create: Next.js app at repo root, `vitest.config.ts`, `.env.example`, `src/lib/smoke.test.ts` (delete in Task 3)
- Modify: `next.config.ts` (`output: "standalone"`), `package.json` scripts, `.gitignore`

**Interfaces:**
- Produces: `npm test` (vitest run), `npm run build`, `npm run dev`; path alias `@/*` → `src/*`.

- [ ] **Step 1:** `git init`, then commit the existing spec and this plan: `git add docs && git commit -m "docs: design and plan"`.
- [ ] **Step 2:** Scaffold into the current folder: `npx create-next-app@latest . --ts --app --tailwind --eslint --src-dir --import-alias "@/*" --use-npm --no-turbopack` (accept the existing `docs/`). If it refuses a non-empty dir, scaffold into a temp dir and move the files in.
- [ ] **Step 3:** `npm i fast-xml-parser server-only` and `npm i -D vitest jsdom tsx @vitejs/plugin-react vite-tsconfig-paths`. Add `"test": "vitest run"`. Vitest config: node environment by default, tsconfig paths.
- [ ] **Step 4:** Set `output: "standalone"` in `next.config.ts`. Make sure `.gitignore` covers `.env*.local`. Add `.env.example` containing `KRDICT_API_KEY=`.
- [ ] **Step 5:** Add a trivial `smoke.test.ts` (`expect(1).toBe(1)`). Run `npm test` (expect PASS) and `npm run build` (expect success).
- [ ] **Step 6:** Commit: `chore: scaffold Next.js app with vitest`.

### Task 2: Check krdict behaviour and record fixtures (checkpoint)

**Owner action needed first:** put the real key in `.env.local` as `KRDICT_API_KEY=...`.

**Files:**
- Create: `scripts/record-fixtures.ts`, `src/lib/krdict/__fixtures__/*.xml`, `docs/superpowers/specs/2026-12-03-krdict-findings.md`

**Interfaces:**
- Produces: fixture files used by Tasks 4 and 6: `search-학교.xml`, `search-수도.xml`, `search-공부하다.xml`, `search-여자.xml`, `search-native.xml` (use 하늘), `search-notfound.xml` (use `qwerty`), `hanja-發-p1.xml`, `hanja-發-p2.xml`, plus `sound-발-p1.xml` for the fallback. Also an error sample `error-020.xml` (call with key `invalid`).

- [ ] **Step 1:** Write `scripts/record-fixtures.ts` (run with `npx tsx --env-file=.env.local scripts/record-fixtures.ts`). It fetches each query and writes the raw body to the fixtures folder, replacing every occurrence of the key with `REDACTED`. Word queries use `part=word&translated=y&trans_lang=1&num=10`. Hanja queries add `advanced=y&target=4&method=include&num=20&sort=popular&start=1|2`.
- [ ] **Step 2:** Run it. Verify: `git grep -n "$KEY"` finds nothing (run with the key in a shell variable, and don't echo it).
- [ ] **Step 3:** Read the fixtures and write the findings doc answering these: the exact XML shape (`channel/total/start/num/item/target_code/word/sup_no/origin/pos/sense/translation/trans_word/trans_dfn`); what separators `origin` uses; whether `start` is a page number or an offset; whether `sort=popular` is honoured with `advanced=y`; whether `target=4` with `q=發` returns 發 words; the error XML shape.
- [ ] **Step 4: Decide.** If `target=4` works, use it. If not, use the sound fallback and say so in the findings. **If neither returns 發 words, stop and report to the owner.** Don't continue to Task 6's related part.
- [ ] **Step 5:** Commit: `test: record krdict fixtures and findings` (fixtures, script, findings; never `.env.local`).

### Task 3: Unihan data

**Files:**
- Create: `src/lib/hanja/unihan.ts`, `src/lib/hanja/data.ts`, `scripts/build-hanja.ts`, `data/hanja.json`, `LICENSE-UNICODE.txt`, `src/lib/hanja/hanja.test.ts`
- Delete: `src/lib/smoke.test.ts`

**Interfaces:**
- Produces:
  - `type HanjaInfo = { ko: string[]; en?: string }`, `type HanjaTable = Record<string, HanjaInfo>`
  - `parseUnihanReadings(text: string): HanjaTable`. Keeps only code points with `kHangul`. `kHangul` values look like `발:0E`, so drop everything from `:` and dedupe.
  - `lookupHanja(char: string): HanjaInfo | undefined` (imports `data/hanja.json`)
  - `shortGloss(en: string | undefined, maxParts = 3): string | undefined`. Splits on `;`, trims, keeps the first `maxParts` parts and joins them with `"; "`.

- [ ] **Step 1: Failing tests**

```ts
test('parses kHangul and kDefinition, skips chars without kHangul', () => {
  const t = parseUnihanReadings([
    'U+767C\tkDefinition\tissue; dispatch, send out; emit; shoot',
    'U+767C\tkHangul\t발:0E',
    'U+4E00\tkDefinition\tone',            // no kHangul -> excluded
    '# comment',
  ].join('\n'));
  expect(t['發']).toEqual({ ko: ['발'], en: 'issue; dispatch, send out; emit; shoot' });
  expect(t['一']).toBeUndefined();
});
test('multiple readings are split and deduped', () => {
  const t = parseUnihanReadings('U+5973\tkHangul\t녀:0E 여:N');
  expect(t['女'].ko).toEqual(['녀', '여']);
});
test('shortGloss keeps first 3 parts', () => {
  expect(shortGloss('issue; dispatch, send out; emit; shoot')).toBe('issue; dispatch, send out; emit');
  expect(shortGloss(undefined)).toBeUndefined();
});
test('real data contains 發 with reading 발', () => {
  expect(lookupHanja('發')?.ko).toContain('발');
  expect(lookupHanja('學')?.en).toMatch(/learn/);
});
```

- [ ] **Step 2:** Run `npm test`. Expect FAIL (modules missing).
- [ ] **Step 3:** Implement `parseUnihanReadings` and `shortGloss`. Write `scripts/build-hanja.ts`: download `https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip` (pin this version; if it 404s, use the newest released version and update this line), unzip `Unihan_Readings.txt` in memory (`npm i -D fflate`), parse it, and write `data/hanja.json`. Copy the Unicode license text to `LICENSE-UNICODE.txt`.
- [ ] **Step 4:** Run `npx tsx scripts/build-hanja.ts`, then implement `lookupHanja`, then `npm test`. Expect PASS. Check that `data/hanja.json` is under about 1 MB.
- [ ] **Step 5:** Commit: `feat: bundle Unihan Korean readings and English glosses`.

### Task 4: krdict parsing and client

**Files:**
- Create: `src/lib/krdict/types.ts`, `parse.ts`, `client.ts`, `src/lib/krdict/parse.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type DictEntry = { id: string /* target_code */; word: string; supNo: number;
                     origin: string | null; pos: string; glosses: string[] /* trans_word per sense, in order */ };
  type SearchPage = { total: number; entries: DictEntry[] };
  type RelatedPage = { entries: DictEntry[]; hasMore: boolean };
  class KrdictError extends Error { constructor(code: string, message?: string); code: string /* krdict error_code, or 'network' | 'parse' */ }
  interface Dictionary {
    lookupWord(word: string): Promise<DictEntry[]>;
    wordsWithHanja(hanja: string, sound: string, page: number): Promise<RelatedPage>; // page is 1-based, 20 per page, unfiltered except as noted in Task 6
  }
  parseSearchResponse(xml: string): SearchPage   // throws KrdictError on <error> or malformed XML
  createKrdictDictionary(apiKey: string, fetchImpl?: typeof fetch): Dictionary  // 'server-only'
  ```

- [ ] **Step 1: Failing tests** (from Task 2 fixtures; adjust expected glosses to what the fixtures actually contain)

```ts
test('학교: one entry with origin 學校 and an English gloss', () => {
  const p = parseSearchResponse(fx('search-학교.xml'));
  const e = p.entries.find(e => e.word === '학교')!;
  expect(e.origin).toBe('學校'); expect(e.glosses[0]).toMatch(/school/i);
});
test('수도: several entries with distinct origins', () => {
  const origins = parseSearchResponse(fx('search-수도.xml')).entries.map(e => e.origin);
  expect(new Set(origins).size).toBeGreaterThan(1);
});
test('native word has null origin', () => {
  expect(parseSearchResponse(fx('search-native.xml')).entries[0].origin).toBeNull();
});
test('not found -> zero entries', () => {
  expect(parseSearchResponse(fx('search-notfound.xml')).entries).toEqual([]);
});
test('error response throws KrdictError with code', () => {
  expect(() => parseSearchResponse(fx('error-020.xml'))).toThrow(expect.objectContaining({ code: '020' }));
});
test('garbage throws KrdictError parse', () => {
  expect(() => parseSearchResponse('<html>oops')).toThrow(expect.objectContaining({ code: 'parse' }));
});
test('client builds hanja-search URL and maps page to start', async () => {
  const calls: string[] = [];
  const d = createKrdictDictionary('K', async (u) => { calls.push(String(u)); return new Response(fx('hanja-發-p1.xml')); });
  await d.wordsWithHanja('發', '발', 2);
  const u = new URL(calls[0]);
  expect(u.searchParams.get('target')).toBe('4'); expect(u.searchParams.get('q')).toBe('發');
  expect(u.searchParams.get('start')).toBe(/* per findings: '2' if page index, '21' if offset */ EXPECTED_START);
});
test('network failure -> KrdictError network', async () => {
  const d = createKrdictDictionary('K', async () => { throw new Error('ECONNRESET'); });
  await expect(d.lookupWord('학교')).rejects.toMatchObject({ code: 'network' });
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL.
- [ ] **Step 3:** Implement. In the parser, `fast-xml-parser` with `isArray` for `item`, `sense` and `translation`. Strip nothing from `origin` here (alignment handles that). An empty origin becomes `null`. `lookupWord` uses `part=word&translated=y&trans_lang=1&num=100` and keeps only entries whose `word` equals the query exactly. `wordsWithHanja` uses the method from Task 2's decision. `hasMore = startIndexOfThisPage + 20 < total`, or, in fallback mode, whether krdict reported more pages. Every fetch passes `next: { revalidate: 86400 }` and a 10 s `AbortSignal.timeout`. Errors are logged with `console.error` and never include the key.
- [ ] **Step 4:** `npm test`. Expect PASS.
- [ ] **Step 5:** Commit: `feat: krdict client and XML parser`.

### Task 5: Hanja ↔ syllable alignment

**Files:**
- Create: `src/lib/breakdown/align.ts`, `src/lib/breakdown/align.test.ts`

**Interfaces:**
- Consumes: `lookupHanja`, `shortGloss` (Task 3)
- Produces:
  ```ts
  type Segment =
    | { kind: 'hanja'; char: string; syllable: string; dictReading?: string /* set only when it differs from syllable */; gloss?: string }
    | { kind: 'native'; text: string };
  type Breakdown = { aligned: true; segments: Segment[] } | { aligned: false; hanja: string };
  alignWord(word: string, origin: string): Breakdown
  matchesReading(syllable: string, reading: string): boolean
  ```

Rules: strip from `origin` every character that is not Hanja (CJK Unified Ideographs incl. extensions and compatibility) or Hangul. Then walk `origin` and `word` together. Hanja pairs with the next syllable. A run of Hangul in origin must equal the same run in word and becomes one `native` segment. Any leftover, length mismatch or failed `matchesReading` gives `{ aligned: false, hanja: <stripped origin> }`. A Hanja with no Unihan readings is accepted positionally. `matchesReading` uses Hangul jamo decomposition: equal, or the reading's initial ㄹ→ㄴ/ㅇ or ㄴ→ㅇ gives the syllable (initial-sound rule; also covers 률→율 after vowels). `dictReading` is the first Unihan reading that matches when no reading equals the syllable exactly.

- [ ] **Step 1: Failing tests**

```ts
const chars = (b: Breakdown) => b.aligned ? b.segments.map(s => s.kind === 'hanja' ? `${s.char}${s.syllable}` : `[${s.text}]`) : null;
test('학교 學校', () => expect(chars(alignWord('학교', '學校'))).toEqual(['學학', '校교']));
test('hybrid 공부하다 工夫하다', () => expect(chars(alignWord('공부하다', '工夫하다'))).toEqual(['工공', '夫부', '[하다]']));
test('initial-sound rule 여자 女子 shows dict reading', () => {
  const b = alignWord('여자', '女子'); expect(b.aligned && b.segments[0]).toMatchObject({ syllable: '여', dictReading: '녀' });
});
test('비율 比率 (률→율 mid-word)', () => expect(alignWord('비율', '比率').aligned).toBe(true));
test('separators stripped', () => expect(chars(alignWord('발전', '發^展'))).toEqual(['發발', '展전']));
test('length mismatch falls back', () => expect(alignWord('발전', '發展的')).toEqual({ aligned: false, hanja: '發展的' }));
test('wrong reading falls back', () => expect(alignWord('학교', '學生').aligned).toBe(false));
test('gloss attached from Unihan', () => {
  const b = alignWord('발전', '發展'); expect(b.aligned && (b.segments[0] as any).gloss).toMatch(/issue|emit/);
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL.
- [ ] **Step 3:** Implement `alignWord` and `matchesReading` in `align.ts`.
- [ ] **Step 4:** `npm test`. Expect PASS. Also run `alignWord` over every entry in the Task 2 fixtures that has an origin. If any real case falls back unexpectedly, add it as a test and fix it.
- [ ] **Step 5:** Commit: `feat: align Hanja origin with Hangul syllables`.

### Task 6: Service layer

**Files:**
- Create: `src/lib/service.ts`, `src/lib/service.test.ts`, `src/lib/dictionary.ts` (`getDictionary()`: memoized `createKrdictDictionary(process.env.KRDICT_API_KEY!)`, throws a clear error if the key is unset)

**Interfaces:**
- Consumes: `Dictionary`, `DictEntry`, `KrdictError` (Task 4); `alignWord`, `Breakdown` (Task 5)
- Produces:
  ```ts
  type WordCard = { entry: DictEntry; breakdown: Breakdown | null /* null = no Hanja origin */ };
  type WordResult = { status: 'ok'; cards: WordCard[] } | { status: 'not-found' } | { status: 'error'; message: string };
  getWordResults(dict: Dictionary, q: string): Promise<WordResult>
  getRelated(dict: Dictionary, p: { hanja: string; sound: string; page: number; excludeId?: string }): Promise<RelatedPage>
  ```
  `getRelated` keeps only entries whose `origin` contains `hanja`, drops `excludeId`, and passes `hasMore` through. In fallback mode it keeps fetching krdict pages until it has 20 matches or runs out. Error messages: `010` → "Daily dictionary limit reached — try again tomorrow."; `020`/`021` → "Dictionary API key is invalid or disabled."; anything else → "Couldn't reach the dictionary. Try again."

- [ ] **Step 1: Failing tests** (use a fake `Dictionary`. Test helpers: `e(id, word, origin)` builds a `DictEntry`; `fake({ word?, related?, throws? })` returns a `Dictionary` whose `wordsWithHanja` returns `{ entries: related, hasMore: false }`)

```ts
test('homographs become separate cards, in dictionary order', async () => {
  const r = await getWordResults(fake({ word: [e('1','수도','首都'), e('2','수도','水道')] }), '수도');
  expect(r.status === 'ok' && r.cards.map(c => c.entry.origin)).toEqual(['首都', '水道']);
});
test('native word -> card with null breakdown', async () => {
  const r = await getWordResults(fake({ word: [e('3','하늘',null)] }), '하늘');
  expect(r.status === 'ok' && r.cards[0].breakdown).toBeNull();
});
test('nothing found (e.g. English input)', async () => {
  expect(await getWordResults(fake({ word: [] }), 'hello')).toEqual({ status: 'not-found' });
});
test('krdict limit -> friendly error', async () => {
  const r = await getWordResults(fake({ throws: new KrdictError('010') }), '학교');
  expect(r).toEqual({ status: 'error', message: 'Daily dictionary limit reached — try again tomorrow.' });
});
test('related: filters to entries containing the hanja and excludes by id, not spelling', async () => {
  const page = await getRelated(fake({ related: [e('10','발전','發展'), e('11','발전','發電'), e('12','발달','發達'), e('13','발','足')] }),
    { hanja: '發', sound: '발', page: 1, excludeId: '10' });
  expect(page.entries.map(x => x.id)).toEqual(['11', '12']);
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL.
- [ ] **Step 3:** Implement `service.ts` and `dictionary.ts` (both import `'server-only'`).
- [ ] **Step 4:** `npm test`. Expect PASS.
- [ ] **Step 5:** Commit: `feat: word lookup and related-words service`.

### Task 7: Page, related route and UI

**Files:**
- Create: `src/app/api/related/route.ts`, `src/app/components/{SearchBox,WordCards,CharacterTile,RelatedPanel}.tsx`, `src/lib/query.ts`, `src/lib/query.test.ts`
- Modify: `src/app/page.tsx`, `src/app/layout.tsx` (title "Eowon", `lang="ko"`)

**Interfaces:**
- Consumes: `getWordResults`, `getRelated`, `getDictionary` (Task 6)
- Produces:
  - `normalizeQuery(raw: string | string[] | undefined): string` in `src/lib/query.ts`. Takes the first value if it's an array, then trims.
  - `GET /api/related?hanja=發&sound=발&page=1&exclude=<id>` → 200 `RelatedPage` JSON, 400 if `hanja` is missing, 502 `{ error: string }` on `KrdictError`.
  - `WordCards` (client) props: `{ cards: WordCard[] }`.

- [ ] **Step 1: Failing test**

```ts
test('normalizeQuery', () => {
  expect(normalizeQuery('  발전 ')).toBe('발전');
  expect(normalizeQuery(['학교', 'x'])).toBe('학교');
  expect(normalizeQuery(undefined)).toBe('');
  expect(normalizeQuery('   ')).toBe('');
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL. Then implement `normalizeQuery` and run again. Expect PASS.
- [ ] **Step 3:** Build the page following the spec's Layout sketch.
  - `page.tsx` (server) reads `searchParams.q` through `normalizeQuery`. An empty query renders only the search box and history, with no krdict call. Otherwise it calls `getWordResults`.
  - `SearchBox` (client) pushes `/?q=`.
  - Each card shows headword, Hanja, part of speech and the first 1–2 glosses. If the breakdown is aligned, it shows `CharacterTile`s. If not, it shows the Hanja string as one piece. A native entry shows "No Hanja origin".
  - Tiles show the Hanja, the syllable (with "여 (녀)" when `dictReading` is set) and the gloss. Hanja tiles are buttons. Native segments are plain text.
  - Clicking a tile opens `RelatedPanel` under that card, only one at a time, with the selected tile highlighted. The panel fetches `/api/related`, lists rows (headword, Hanja, first gloss) that link to `/?q=<word>`, and shows **View more** while `hasMore` is true. It shows an inline error with a Retry button on failure.
  - States: "Not found" message, error banner, loading text in the panel.
- [ ] **Step 4:** With `.env.local` set, run `npm run dev` and check in the browser pane: 발전 (tiles, click 發, related list, View more, click 발명 updates the URL), 수도 (several cards), 공부하다 (하다 plain), 여자 ("여 (녀)"), 하늘 ("No Hanja origin"), `hello` ("Not found"). Then check that no client chunk contains the key: `npm run build`, then search `.next/static` for the key value. Expect no match.
- [ ] **Step 5:** Commit: `feat: search page with character breakdown and related words`.

### Task 8: Search history

**Files:**
- Create: `src/lib/history.ts`, `src/lib/history.test.ts`, `src/app/components/RecentSearches.tsx`, `src/app/components/RecordSearch.tsx`
- Modify: `src/app/page.tsx` (render `RecentSearches` under the search box, and `RecordSearch q={q}` only when `status === 'ok'`)

**Interfaces:**
- Produces: `getHistory(): string[]`, `addToHistory(q: string): void`, `clearHistory(): void`. Key `eowon:history`, max 50. Changes dispatch a `window` event `eowon:history` so `RecentSearches` re-renders.

- [ ] **Step 1: Failing tests** (`// @vitest-environment jsdom`)

```ts
beforeEach(() => localStorage.clear());
test('newest first, deduped by moving to top', () => {
  addToHistory('학교'); addToHistory('발전'); addToHistory('학교');
  expect(getHistory()).toEqual(['학교', '발전']);
});
test('caps at 50', () => {
  for (let i = 0; i < 60; i++) addToHistory(`w${i}`);
  expect(getHistory()).toHaveLength(50); expect(getHistory()[0]).toBe('w59');
});
test('clear', () => { addToHistory('a'); clearHistory(); expect(getHistory()).toEqual([]); });
test('corrupt JSON reads as empty', () => {
  localStorage.setItem('eowon:history', '{nope'); expect(getHistory()).toEqual([]);
});
test('storage that throws is ignored', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  expect(() => addToHistory('x')).not.toThrow();
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL.
- [ ] **Step 3:** Implement `history.ts` and the two components. `RecentSearches` renders after mount to avoid a hydration mismatch. It shows "Recent: a · b · c" as links, plus a "clear" button.
- [ ] **Step 4:** `npm test`. Expect PASS. In the browser, search 학교 then `hello`: only 학교 is recorded. Reload: history persists. Clear empties it.
- [ ] **Step 5:** Commit: `feat: local search history`.

### Task 9: Docker and README

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `README.md`

- [ ] **Step 1:** Multi-stage `Dockerfile`: a `node:22-alpine` base (LTS for the image; local dev is on Node 26). Stages: `deps` (`npm ci`), `build` (`npm run build`), `run` (copy `.next/standalone`, `.next/static` and `public`; user `node`; `ENV PORT=3000 HOSTNAME=0.0.0.0`; `CMD ["node","server.js"]`). No key in the build. `.dockerignore` excludes `node_modules`, `.next`, `.env*`, `.git`.
- [ ] **Step 2:** README covers: what it is; setup (`.env.local`, `npm run dev`); `npm test`; regenerating `data/hanja.json`; `docker build -t eowon .` and `docker run -p 3000:3000 -e KRDICT_API_KEY=... eowon`; a note that it's meant for a home network, and a public instance should sit behind a reverse-proxy password because the krdict daily quota would otherwise be open to anyone; data credits (krdict, Unicode Unihan license).
- [ ] **Step 3: Verify.** Docker isn't installed on this machine. Run `npm run build`, then `node .next/standalone/server.js` with `.next/static` copied the way the Dockerfile does, and check that the page loads and a lookup works. Report that the image build itself is unverified until the owner runs it.
- [ ] **Step 4:** Commit: `chore: Dockerfile and README`.
