# Character Colors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Color each Hanja and its Hangul syllable consistently on the word card, and color the clicked character (Hanja and syllable) in the "Words with X" list.

**Architecture:** One pure module assigns palette colors per card and maps headword positions to Hanja. `getRelated` adds per-row highlight positions computed on the server with the existing `alignOrigins`. The UI components take a color index and paint the listed positions.

**Tech Stack:** Existing app: Next.js 16, React 19, Tailwind 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-character-colors-design.md`

## Global Constraints

- Palette of six colors, each with a light shade (Tailwind 600) and a dark shade (Tailwind 400): orange, sky, emerald, violet, rose, amber. The full class strings must appear literally in source so Tailwind picks them up.
- Colors are assigned per card, by character identity, in order of first appearance across all of that card's aligned spellings. The seventh distinct character wraps back to the first color.
- Native segments, unaligned breakdowns and glosses stay uncolored.
- A headword syllable is colored only when every aligned spelling pairs it with the same character.
- Never color a syllable the alignment didn't pair. An unaligned related row gets only its Hanja colored.
- Positions are code-point indexes (`Array.from`) into the raw `entry.word` and `entry.origin` strings.

## Review Focus

1. **Hanja appearing twice in a related word** (怒發大發하다): both Hanja and both syllables colored. (Task 2 test)
2. **Related row with slash alternatives** where only some spellings align: word positions come only from aligned spellings that contain the character. (Task 2 test)
3. **Multi-word headword with a space** (여자 대학): position mapping skips the space, and the space is never colored. (Task 1 test)
4. **A card with more than six distinct characters:** colors wrap and nothing crashes. (Task 1 test)
5. **Dark-mode legibility** of every palette color on the card and panel backgrounds. (Task 3 visual check)

---

Work on branch `feat/char-colors` cut from `main`.

### Task 1: Color assignment and headword positions

**Files:**
- Create: `src/lib/colors.ts`, `src/lib/colors.test.ts`
- Modify: `src/lib/breakdown/align.ts` (add `hanjaAtWordPositions`), `src/lib/breakdown/align.test.ts`

**Interfaces:**
- Produces:
  - `hanjaAtWordPositions(word: string, b: Breakdown): (string | null)[]` in `align.ts`. Length is `Array.from(word).length`. Each entry is the Hanja paired with that code point, or `null` for native text, whitespace, or any position when `b` is unaligned.
  - `PALETTE: readonly string[]` in `colors.ts`: six class strings like `"text-orange-600 dark:text-orange-400"`.
  - `assignColors(breakdowns: Breakdown[]): Map<string, number>` maps a Hanja to its palette index. It skips unaligned breakdowns and native segments, uses first-appearance order across breakdowns in sequence, and wraps with `% PALETTE.length`.
  - `headwordColors(word: string, breakdowns: Breakdown[], colors: Map<string, number>): (number | null)[]`. One entry per code point of `word`. A position gets a color only if every aligned breakdown maps it to the same Hanja; otherwise it's `null`.

- [ ] **Step 1: Failing tests**

```ts
// align.test.ts
test("hanjaAtWordPositions maps syllables to hanja and skips spaces/native", () => {
  expect(hanjaAtWordPositions("여자 대학", alignWord("여자 대학", "女子大學"))).toEqual(["女", "子", null, "大", "學"]);
  expect(hanjaAtWordPositions("공부하다", alignWord("공부하다", "工夫하다"))).toEqual(["工", "夫", null, null]);
  expect(hanjaAtWordPositions("발전", alignWord("발전", "發展的"))).toEqual([null, null]); // unaligned
});

// colors.test.ts
const b = (w: string, o: string) => alignOrigins(w, o);
test("first-appearance order, shared char keeps one color across spellings", () => {
  const c = assignColors(b("어원", "語源/語原"));
  expect([c.get("語"), c.get("源"), c.get("原")]).toEqual([0, 1, 2]);
});
test("six distinct characters use colors 0..5", () => {
  expect(assignColors(b("여자 고등학교", "女子高等學校")).get("校")).toBe(5);
});
test("seventh distinct character wraps to color 0", () => {
  // 學 校 生 活 女 子 -> 0..5; 大 is the 7th distinct char -> 0
  const c = assignColors([...b("학교생활", "學校生活"), ...b("여자대학", "女子大學")]);
  expect(c.get("大")).toBe(0);
});
test("no origin -> no colors", () => expect(assignColors(b("하늘", "")).size).toBe(0));
test("unaligned and native segments get no color", () => {
  expect(assignColors(b("발전", "發展的")).size).toBe(0);
  expect([...assignColors(b("공부하다", "工夫하다")).keys()]).toEqual(["工", "夫"]);
});
test("headwordColors colors only syllables all spellings agree on", () => {
  const bd = b("어원", "語源/語原");
  expect(headwordColors("어원", bd, assignColors(bd))).toEqual([0, null]);
  const one = b("여자 대학", "女子大學");
  expect(headwordColors("여자 대학", one, assignColors(one))).toEqual([0, 1, null, 2, 3]);
});
```

- [ ] **Step 2:** Run `npm test`. Expect FAIL (missing exports).
- [ ] **Step 3:** Implement `hanjaAtWordPositions` in `align.ts` by walking the segments against `Array.from(word)` and skipping whitespace code points. Implement `colors.ts`.
- [ ] **Step 4:** Run `npm test`. Expect all PASS.
- [ ] **Step 5:** Commit: `feat: per-card character color assignment`.

### Task 2: Highlight positions in related rows

**Files:**
- Modify: `src/lib/service.ts`, `src/lib/service.test.ts`, `src/app/api/related/route.ts` (type only)

**Interfaces:**
- Consumes: `alignOrigins` (existing), `hanjaAtWordPositions` (Task 1)
- Produces in `service.ts`:
  ```ts
  type Highlight = { word: number[]; origin: number[] };
  type RelatedRow = DictEntry & { highlight: Highlight };
  type RelatedResult = { entries: RelatedRow[]; hasMore: boolean };
  getRelated(dict, p): Promise<RelatedResult>   // return type changes from RelatedPage
  highlightFor(entry: DictEntry, hanja: string): Highlight
  ```
  `origin` holds every index `i` where `Array.from(entry.origin)[i] === hanja`. `word` is the sorted union, over the aligned breakdowns from `alignOrigins(entry.word, entry.origin)`, of indexes where `hanjaAtWordPositions` equals `hanja`.

- [ ] **Step 1: Failing tests** (in `service.test.ts`)

```ts
const hl = (word: string, origin: string, hanja = "發") => highlightFor(e("x", word, origin), hanja);
test("highlight: simple", () => expect(hl("발달", "發達")).toEqual({ word: [0], origin: [0] }));
test("highlight: hybrid", () => expect(hl("개발하다", "開發하다")).toEqual({ word: [1], origin: [1] }));
test("highlight: character twice", () => expect(hl("노발대발하다", "怒發大發하다")).toEqual({ word: [1, 3], origin: [1, 3] }));
test("highlight: unaligned row colors only the hanja", () => expect(hl("발전", "發展的")).toEqual({ word: [], origin: [0] }));
test("highlight: slash alternatives, only aligned spellings with the char count", () =>
  expect(hl("어원", "語源/語原", "原")).toEqual({ word: [1], origin: [4] }));
test("getRelated rows carry highlights", async () => {
  const page = await getRelated(fake({ related: [e("12", "발달", "發達")] }), { hanja: "發", sound: "발", page: 1 });
  expect(page.entries[0].highlight).toEqual({ word: [0], origin: [0] });
});
```

- [ ] **Step 2:** `npm test`. Expect FAIL.
- [ ] **Step 3:** Implement `highlightFor` and map it over the filtered entries in `getRelated`.
- [ ] **Step 4:** `npm test` and `npx tsc --noEmit -p .`. Expect PASS and clean. The route compiles unchanged because it returns whatever `getRelated` returns.
- [ ] **Step 5:** Commit: `feat: related rows carry highlight positions`.

### Task 3: Paint colors in the UI

**Files:**
- Modify: `src/app/components/CharacterTile.tsx` (prop `color: number | undefined`), `src/app/components/WordCards.tsx`, `src/app/components/RelatedPanel.tsx` (prop `color: number | undefined`; rows typed `RelatedRow`)
- Create: `src/app/components/Colored.tsx` with `Colored({ text, positions, colorIndex }: { text: string; positions: Map<number, number> | number[]; colorIndex?: number })`. It renders `Array.from(text)` and wraps a code point in a `<span className={PALETTE[c]}>` when that index is colored. A Map gives a per-index color (headword and origin); an array plus `colorIndex` gives a single color (related rows).

**Interfaces:**
- Consumes: `PALETTE`, `assignColors`, `headwordColors` (Task 1); `RelatedRow` (Task 2)

- [ ] **Step 1:** In `WordCards`, per card, compute `colors = assignColors(breakdowns)`. Then:
  - **Header headword:** use `headwordColors`.
  - **Header origin:** color each Hanja code point by `colors.get(ch)`.
  - **Tiles:** pass `color={colors.get(s.char)}`. The tile applies the class to the Hanja and the syllable line (including the "(녀)" hint) but not the gloss.
  - **Panel:** pass the opened tile's color to `RelatedPanel`, which paints `highlight.word` on the word and `highlight.origin` on the origin, both in that one color.
- [ ] **Step 2:** `npx tsc --noEmit -p .`, `npm run lint` and `npm test`. Expect clean and all PASS.
- [ ] **Step 3: Browser check** with the dev server, in light and dark color schemes (use `resize_window` `colorScheme`):
  - 발전: 發/발 and 展/전 in two different colors, in the tiles and the header.
  - Click 發: every row's 發 and its syllable are in 發's color. 노발대발하다 has two colored pairs.
  - 어원: 어 and 語 colored, 원 plain in the header, 源 and 原 different colors.
  - 공부하다: 하다 plain.
  - Every color is legible on both backgrounds. If a shade is weak in one scheme, adjust it and record why.
- [ ] **Step 4:** Commit: `feat: color characters and syllables across the page`.
