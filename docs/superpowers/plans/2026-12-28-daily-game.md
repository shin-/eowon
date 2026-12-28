# Daily Word Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A two-round daily game at `/play`: from a Hanja and an English meaning, write the Korean word in four attempts.

**Architecture:** A script turns the krdict export into `data/play.json`, one puzzle list per round. Pure functions pick the day's puzzle, build hints and judge guesses, behind a stateless `/api/play` route. A client component plays the game and saves every attempt to local storage.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind 4, TypeScript, Vitest 5. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-daily-game-design.md`

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (AGENTS.md).
- Never call krdict's API, in the game or the script.
- `data/play.json` and server code never reach the client bundle. The answer reaches the browser only once its round is over.
- 2 rounds, 4 attempts each. Round 1: 초급 and 중급. Round 2: 고급, used at least 11 times, spelling not shared with another word.
- Words of 2 to 4 syllables, written entirely in Hanja. At most 6 alternates.
- The day is the visitor's local date, `YYYY-MM-DD`.

## Review Focus

1. A failed or slow request, or a double click, must never use up an attempt or submit twice. (Task 3, Task 4 browser check)
2. Enter while a syllable is still being composed must not submit half a word. (Task 4 browser check)
3. Decomposed Hangul (NFD) must match the composed answer. (Task 2)
4. A new `play.json` deployed mid-day must not judge a saved game against a different word. (Task 2, Task 3)
5. The same game open in two tabs, or corrupt or blocked storage, must not break or reset it. (Task 3)

---

### Task 1: Puzzle list

**Files:**
- Create: `src/lib/play/puzzles.ts`, `src/lib/play/puzzles.test.ts`, `src/lib/play/data.test.ts`, `scripts/build-play.mts`, `data/play.json`
- Create: `src/lib/daily/curated.ts` (moves `EXCLUDED` and `GLOSSES` out of `scripts/build-daily.mts`), `scripts/krdict-export.mts` (moves `download` and `exportedWords` out of it)
- Modify: `scripts/build-daily.mts` to import both

**Interfaces:**
- Consumes: `ExportEntry`, `countUsage` (`daily/export`), `cleanMeaning`, `shuffle` (`daily/select`), `alignWord` (`breakdown/align`), `lookupHanja` (`hanja/data`)
- Produces:
```ts
export const MIN_USES = 11; export const MAX_ALTERNATES = 6;
export type Puzzle = { hanja: string; word: string; origin: string; gloss: string; alternates: string[] };
export function buildPuzzles(entries: ExportEntry[]): [Puzzle[], Puzzle[]]; // round 1, round 2, unshuffled
```

- [ ] **Step 1: Write failing tests** in `puzzles.test.ts`, using small hand-made entries and real Hanja:
  - round 1 gets 초급 and 중급 words, round 2 gets 고급; ungraded words are in neither
  - a 고급 word with 10 uses is left out, with 11 it is kept
  - a 고급 word whose spelling belongs to another entry with a different origin is left out
  - left out: 1 or 5 syllables, `工夫하다`, `身世/身勢`, no gloss, `數字` 숫자 (`alignWord` not aligned), an `EXCLUDED` word, 전세 "jeonse"
  - `GLOSSES` replaces the prompt for 고전 古典
  - the chosen character occurs once in the word and has a `cleanMeaning`; the choice is the same on every run
  - 교장 校長 "principal" with 校 has the alternate 학교장; 교장하다-style verb forms, words without the character, and the word itself are never alternates
  - translations match per `;` part, ignoring case and a leading "being", "to", "a", "an" or "the"
  - 7 alternates drops the puzzle, 6 keeps it
- [ ] **Step 2:** `npx vitest run src/lib/play` — Expected: FAIL, cannot find `./puzzles`
- [ ] **Step 3: Implement.** For the Korean-sound check, romanize the word syllable by syllable (Revised Romanization tables for initial, vowel and final) and drop the puzzle when the gloss, without spaces, hyphens or case, equals it.
- [ ] **Step 4:** Run again — Expected: PASS
- [ ] **Step 5: Write `data.test.ts`** against `data/play.json`: each round has more than 365 puzzles with unique `word`+`origin`; every puzzle's `origin` contains `hanja` once; `alignWord` aligns; no more than 6 alternates. Expected first run: FAIL, no such file.
- [ ] **Step 6: Write the script.** Output is `{ "rounds": [[…], […]] }`, each round shuffled with a fixed seed, one puzzle per line. Print the count per round. Run `npx tsx scripts/build-play.mts`, then `npx tsx scripts/build-daily.mts`. Expected: about 3,500 and 2,600 puzzles; `git diff --stat data/daily.json` is empty.
- [ ] **Step 7:** Read 40 random puzzles per round. Fix rules for anything offensive or misleading, with a test each.
- [ ] **Step 8:** Full suite, `npx tsc --noEmit`, `npx eslint src scripts`. Commit `feat(play): puzzle lists`.

### Task 2: Daily puzzle, hints and API

**Files:**
- Create: `src/lib/play/types.ts`, `src/lib/play/game.ts`, `src/lib/play/game.test.ts`, `src/lib/play/data.ts`, `src/app/api/play/route.ts`, `src/app/api/play/route.test.ts`
- Modify: `src/lib/daily/pick.ts` to export `dayNumber(day: string): number | null`, used by `pickForDay`

**Interfaces:**
- Consumes: `Puzzle` (Task 1), `getDaily(day)` (`daily/data`), `alignWord`, `assignColors`
- Produces, in `types.ts` (no imports, safe for the client):
```ts
export const ROUNDS = 2; export const ATTEMPTS = 4;
export type PuzzleView = { hanja: string; reading: string; meaning: string; prompt: string };
/** One string per syllable; "" is still hidden. Null on attempt 1. */
export type Hint = string[] | null;
export type Solution = { word: string; gloss: string; alternates: string[]; hanja: { char: string; reading: string; meaning: string; color: number }[] };
export type PlayRequest = { day: string; round: number; attempt: number; hanja: string; prompt: string; guess: string | null };
export type PlayReply = { correct: boolean; hint: Hint; solution: Solution | null };
```
- Produces, in `game.ts` and `data.ts`:
```ts
export function pickPuzzle(list: Puzzle[], day: string, conflicts: (p: Puzzle) => boolean): Puzzle | null;
export function hintFor(p: Puzzle, attempt: number): Hint;
export function judge(p: Puzzle, attempt: number, guess: string | null): PlayReply;
export function puzzleFor(day: string, round: number): Puzzle | null; // data.ts
```

- [ ] **Step 1: Write failing tests** in `game.test.ts`:
  - `hintFor` 친절/親: `null`, `["", ""]`, `["친", ""]`, `["친", "ㅈ"]` for attempts 1 to 4; 친환경 gives `["친", "ㅎ", "ㄱ"]` on attempt 4
  - `judge`: the word and an alternate are correct and carry the solution; a wrong guess or a skip on attempts 1 to 3 has `solution: null` and the next attempt's hint; on attempt 4 it has the solution
  - an NFD guess and surrounding spaces still match
  - the solution lists every Hanja in order, with its reading in this word, a meaning ("" if unknown) and a different color each
  - `pickPuzzle`: consecutive days differ; a conflicting puzzle is replaced by the first free one counting from half the list away; the same input gives the same puzzle; a bad date gives null
- [ ] **Step 2: Write failing tests** in `route.test.ts`:
  - GET returns exactly the four `PuzzleView` keys; `reading` is the syllable in the word
  - 400 for a bad date, round 0 or 3, attempt 0 or 5, malformed JSON, or a guess that isn't 1 to 10 Hangul syllables
  - 409 when `hanja` or `prompt` isn't that day's puzzle
  - over 400 days, the two rounds never share a Hanja, neither uses that day's Hanja of the day, and neither answer is among its words
- [ ] **Step 3:** `npx vitest run src/lib/play src/app/api/play` — Expected: FAIL, modules missing
- [ ] **Step 4: Implement.** `puzzleFor(day, 2)` treats round 1's Hanja as a conflict. GET has `Cache-Control: public, max-age=3600`; POST has `no-store`.
- [ ] **Step 5:** Run again, then the full suite, tsc and eslint — Expected: PASS. Commit `feat(play): daily puzzle, hints and API`.

### Task 3: Game progress

**Files:** Create `src/lib/play/progress.ts`, `src/lib/play/progress.test.ts` (jsdom, like `history.test.ts`)

**Interfaces:**
- Consumes: `types.ts` only
- Produces:
```ts
export type RoundState = { puzzle: PuzzleView; tries: (string | null)[]; hint: Hint; solved: boolean; solution: Solution | null };
export type Game = { day: string; rounds: RoundState[] }; // a round is added when it is opened
export const GAME_KEY = "eowon:play";
export function openRound(game: Game, puzzle: PuzzleView): Game;
export function checkGuess(input: string, tries: (string | null)[]): { guess: string } | { problem: string };
export function applyReply(game: Game, guess: string | null, reply: PlayReply): Game;
export function isOver(round: RoundState): boolean;
export function loadGame(today: string): Game | null; // an unfinished game from an earlier day is dropped on load
export function saveGame(game: Game): void;
```

- [ ] **Step 1: Write failing tests:**
  - `checkGuess` trims and normalizes to NFC; problems for empty, `친ㅈ`, `abc`, more than 10 syllables, and a word already tried
  - `applyReply` adds the try and hint; it does nothing to a round that is over; a win sets `solved`; the solution ends the round
  - save then load returns the same game; another day, corrupt JSON or a wrong shape loads as null; storage that throws is ignored
- [ ] **Step 2:** Run — Expected: FAIL. **Step 3:** Implement. **Step 4:** Run — Expected: PASS
- [ ] **Step 5:** Commit `feat(play): save progress locally`.

### Task 4: The page

**Files:**
- Create: `src/app/play/page.tsx`, `src/app/components/SiteHeader.tsx`, `src/app/components/KrdictCredit.tsx`, `src/app/components/play/Game.tsx` (state and requests), `Round.tsx` (one round in play), `RoundSummary.tsx`
- Modify: `src/app/page.tsx` (use `SiteHeader`), `src/app/components/DailyHanja.tsx` (use `KrdictCredit`), `README.md`

**Interfaces:**
- Consumes: Tasks 2 and 3, `PALETTE`, `dayKey`
- `SiteHeader({ playLink?: boolean })`: the current title and subtitle; the home page passes `playLink` for "Play today's word".

- [ ] **Step 1: Build the page** as the spec's sketches show. Behavior to hold to:
  - load the saved game after mount, never while rendering; the day is fixed when the game opens
  - one request at a time: Guess and Skip are disabled while it runs; stop waiting after 10 seconds
  - on failure keep the input and attempt, and say "Couldn't check your answer. Try again."
  - on 409 drop that round and load its puzzle again
  - ignore Enter while `event.nativeEvent.isComposing`
  - adopt a newer saved game on the `storage` event
  - on returning to a finished game on a new day, start the new one
  - announce results and hints with `aria-live="polite"`; hint boxes have a text label ("2 syllables: 친, blank"); focus returns to the input after each attempt
- [ ] **Step 2: Verify in the browser** (light, dark, 375px): win on attempt 1; win with an alternate; skip through to a loss; reload mid-round; reload after finishing; round 2 later; offline then retry; double click on Guess; two tabs; day change; the answer is absent from the GET response and from `.next/static`.
- [ ] **Step 3: README:** the game, `npx tsx scripts/build-play.mts`, and that `data/play.json` is CC BY-SA 2.0 KR.
- [ ] **Step 4:** Full suite, tsc, eslint, `npm run build` — Expected: all pass. Commit `feat(play): daily word game page`.

Real Korean typing (IME) can't be automated here: the owner tries it by hand before merging.
