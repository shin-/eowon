# Hanja of the Day Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Show a pre-generated Hanja and its words on `/` when there is no query, changing at the visitor's local midnight.
**Architecture:** A script crawls krdict once into `data/daily.json`. Pure modules select words and pick by date. A route serves one entry, and a client component requests it with the browser's local date.
**Spec:** `docs/superpowers/specs/2026-12-23-hanja-of-the-day-design.md`

## Global Constraints

- Levels in order 초급, 중급, 고급. 10 words minimum, 15 maximum.
- No krdict call at run time. The full list never reaches a client bundle.
- `/api/daily?date=YYYY-MM-DD`; a missing or impossible date is a 400.

## Review Focus

1. Date math must not shift by a day across time zones or DST.
2. An open tab must update after midnight, and a late response must not overwrite a newer one.
3. Derived forms without a listed noun still appear once.
4. A failed request must leave search usable and be retryable.
5. Nothing may be fetched or shown when a query is active.

### Task 1: Selection and pick (pure)

**Files:** Create `src/lib/day.ts` (moves `dayKey`, `parseDay` out of `metrics/dates.ts`), `src/lib/daily/select.ts`, `src/lib/daily/pick.ts`, and tests.

**Produces:**
```ts
dayKey(d: Date): string; parseDay(s?: string | null): Date | null;                // day.ts
type DailyWord = { word: string; origin: string; gloss: string };
type DailyEntry = { hanja: string; sounds: string[]; meaning: string; words: DailyWord[] };
selectWords(levels: DictEntry[][], hanja: string, max?: number): DailyWord[];     // select.ts
cleanMeaning(en: string | undefined): string | undefined;                          // drops "Kangxi radical N"
shuffle<T>(items: T[], seed: number): T[];
pickForDay<T>(items: T[], day: string): T | null;                                  // pick.ts; null = bad date
```
- [ ] Failing tests: level order; merging to the noun at the easiest level; derived form kept once without its noun; no gloss, phrases, or missing Hanja skipped; max 15; shuffle is deterministic and a permutation; consecutive days give consecutive entries, including across DST; wraps; invalid dates give null.
- [ ] Implement, run all tests, commit.

### Task 2: Generator and data

**Files:** Create `scripts/build-daily.mts`, `data/daily.json`, `src/lib/daily/data.test.ts`.
- [ ] Script: Unihan 17.0.0 `kKoreanEducationHanja`, three krdict queries per character (`level=level1|level2|level3`, num=100), limited concurrency, retry, abort on 010/020/021.
- [ ] Data test: every entry has a unique character, sound, meaning, 10–15 words, and each origin contains the Hanja.
- [ ] Run, inspect a sample, commit.

### Task 3: Route, component, page

**Files:** Create `src/lib/daily/data.ts`, `src/app/api/daily/route.ts` (+ test), `src/app/components/DailyHanja.tsx`. Modify `src/app/page.tsx`, `README.md`.

**Produces:** `getDaily(day: string): DailyView | null`, where `DailyView` is `DailyEntry` with each word carrying `highlight: Highlight`.
- [ ] Failing route tests: valid date 200 with one entry, same date same entry, bad date 400.
- [ ] Implement; render `<DailyHanja />` in `Results` only when `q` is empty.
- [ ] Tests, tsc, lint, build. Browser: light, dark, mobile, click-through, day change, failure and retry, active query makes no request.
- [ ] Commit.
