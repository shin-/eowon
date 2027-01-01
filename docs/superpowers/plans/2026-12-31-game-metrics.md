# Daily Game Metrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show on `/metrics` how many people play the daily game and how hard each round is, and refuse attempts whose date can't be right.

**Architecture:** POST `/api/play` first checks the submitted day against the server's UTC date, then judges the attempt, then records what happened through the existing telemetry, under the player's day. The browser adds two flags to each attempt, worked out from the saved game. The metrics page adds up one more Redis hash per day.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind 4, TypeScript, Vitest 5, node-redis. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-31-game-metrics-design.md`

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (AGENTS.md).
- Metrics never slow down or break the game: record inside `after()`, and do nothing without `REDIS_URL`.
- Store daily totals only: no identifiers, no guesses.
- A day more than one calendar day from the server's UTC date gets status 422, and is neither judged nor counted. GET is unchanged.
- Redis key: `eowon:m:<player's day>:game`.
- Client code imports no server code and no `data/*.json`.

## Review Focus

1. A player far from UTC with a correct clock (UTC+14, UTC-12) must never be refused. (Task 2)
2. A page opened before the deploy sends no flags: it must still play, and must not add plays or perfect games. (Task 1, Task 2)
3. Redis being down or unset must not affect a reply. (Task 2)
4. A refused player must get a way forward: today's game or a message about their clock, never an endless "Try again". (Task 3, Task 4 browser check)
5. Days recorded before this feature, and rounds nobody won, must show "—", not `NaN` or a crash. (Task 1)

---

### Task 1: Count game events

**Files:**
- Modify: `src/lib/play/types.ts`, `src/lib/metrics/events.ts`, `src/lib/metrics/store.ts`, `src/lib/metrics/report.ts`
- Test: `src/lib/metrics/events.test.ts`, `store.test.ts`, `report.test.ts`

**Interfaces:**
- Consumes: `PlayRequest`, `PlayReply`, `ATTEMPTS`, `ROUNDS` from `src/lib/play/types.ts`.
- Produces:
  - `PlayRequest` gains `answered?: boolean` (an answer was already submitted in this game) and `firstTry?: boolean` (round 1 was solved on the first attempt).
  - `MetricEvent` gains `{ type: "game"; day: string; field: string }`.
  - `gameEvents(turn: Pick<PlayRequest, "day" | "round" | "attempt" | "guess" | "answered" | "firstTry">, reply: PlayReply): MetricEvent[]` in `events.ts`.
  - `RawDay` gains `game: Record<string, number>`.
  - `Report` gains `game: { plays: number; perfect: number; rounds: RoundStats[] }`, with `RoundStats = { solvedOn: number[]; lost: number; successRate: number | null; averageGuesses: number | null }`. `solvedOn` has `ATTEMPTS` entries, `rounds` has `ROUNDS`. `successRate` is between 0 and 1.
  - Hash fields: `plays`, `perfect`, `r1:1` to `r1:4`, `r1:lost`, and the same for `r2`.

- [ ] **Step 1: Write the failing tests**

`events.test.ts`, with `turn = { day: "2026-12-31", round: 1, attempt: 1, guess: "친절", answered: false, firstTry: false }`, replies `win = { correct: true, hint: null, solution: {} as Solution }`, `loss = { ...win, correct: false }`, `miss = { correct: false, hint: null, solution: null }`, and `fields = (t, r) => gameEvents(t, r).map((e) => e.type === "game" && e.field)`:

```ts
test("a play counts at the first answer, not at a skip or a later answer", () => {
  expect(gameEvents(turn, miss)).toEqual([{ type: "game", day: "2026-12-31", field: "plays" }]);
  expect(fields({ ...turn, guess: null }, miss)).toEqual([]);
  expect(fields({ ...turn, attempt: 2, answered: true }, miss)).toEqual([]);
  expect(fields({ ...turn, round: 2 }, miss)).toEqual(["plays"]); // round 1 was skipped through
});

test("a finished round counts by the attempt it was solved on, or as lost", () => {
  expect(fields({ ...turn, attempt: 3, answered: true }, win)).toEqual(["r1:3"]);
  expect(fields({ ...turn, round: 2, attempt: 4, answered: true }, loss)).toEqual(["r2:lost"]);
  expect(fields({ ...turn, attempt: 4, guess: null }, loss)).toEqual(["r1:lost"]);
});

test("a perfect game is both rounds on the first attempt", () => {
  const last = { ...turn, round: 2, answered: true, firstTry: true };
  expect(fields(last, win)).toEqual(["r2:1", "perfect"]);
  expect(fields({ ...last, firstTry: false }, win)).toEqual(["r2:1"]);
  expect(fields({ ...last, attempt: 2 }, win)).toEqual(["r2:2"]);
  expect(fields({ ...turn, firstTry: true }, win)).toEqual(["plays", "r1:1"]);
});

test("a page from before the flags existed counts rounds only", () => {
  const { answered, firstTry, ...old } = { ...turn, round: 2 };
  expect(fields(old, win)).toEqual(["r2:1"]);
});
```

`store.test.ts`:

```ts
test("game events go under the player's day, not the server's", async () => {
  const r = fakeRedis();
  await recordEvent(r, "2026-12-31", { type: "game", day: "2026-12-30", field: "plays" });
  expect([...r.data.keys()]).toEqual(["eowon:m:2026-12-30:game"]);
  expect((await readDays(r, ["2026-12-30"]))[0].game).toEqual({ plays: 1 });
});
```

`report.test.ts` (add `game: {}` to the `day` helper):

```ts
test("game counts are added up across days before rates and averages", () => {
  const { game } = summarize([
    day({ game: { plays: 3, perfect: 1, "r1:1": 1, "r1:lost": 1 } }),
    day({ game: { plays: 2, "r1:4": 2, "r2:lost": 1, junk: 9 } }),
  ]);
  expect(game).toEqual({
    plays: 5, perfect: 1,
    rounds: [
      { solvedOn: [1, 0, 0, 2], lost: 1, successRate: 0.75, averageGuesses: 3 },
      { solvedOn: [0, 0, 0, 0], lost: 1, successRate: 0, averageGuesses: null },
    ],
  });
});

test("no games -> no rate or average", () => {
  expect(summarize([]).game.rounds[0]).toEqual({ solvedOn: [0, 0, 0, 0], lost: 0, successRate: null, averageGuesses: null });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/lib/metrics`
Expected: FAIL: `gameEvents` is not a function, and `game` is missing.

- [ ] **Step 3: Implement the interfaces above**

`gameEvents` returns `plays` only when `answered === false` and `guess !== null`; order is play, round, perfect. A round is over when `reply.solution` is not null. In `recordEvent`, the `game` case uses `e.day` and ignores the `day` argument. `readDays` reads the new hash with `hGetAll`.

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run src/lib/metrics` and `npx tsc --noEmit`
Expected: PASS, and no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/metrics src/lib/play/types.ts
git commit -m "feat(metrics): count plays, rounds and perfect games"
```

### Task 2: Check the date and record attempts in the endpoint

**Files:**
- Modify: `src/lib/daily/pick.ts`, `src/app/api/play/route.ts`
- Test: `src/lib/daily/pick.test.ts`, `src/app/api/play/route.test.ts`

**Interfaces:**
- Consumes: `gameEvents` and the `PlayRequest` flags (Task 1), `getTelemetry` from `src/lib/metrics/recorder.ts`.
- Produces: `isNearServerDate(day: string, now: Date): boolean` in `pick.ts`. POST answers 422 with `{ error: "Date out of range" }`.

- [ ] **Step 1: Write the failing tests**

`pick.test.ts`:

```ts
test("a day may be one calendar day from the server's UTC date, no more", () => {
  const now = new Date("2026-12-31T23:59:00Z");
  for (const day of ["2026-12-30", "2026-12-31", "2027-01-01"]) expect(isNearServerDate(day, now), day).toBe(true);
  for (const day of ["2026-12-29", "2027-01-02", "nope"]) expect(isNearServerDate(day, now), day).toBe(false);
});

test("a correct clock is accepted in every time zone, at every hour", () => {
  for (let h = 0; h < 24; h++) {
    const now = new Date(Date.UTC(2026, 11, 31, h, 30));
    for (let offset = -12; offset <= 14; offset++) {
      const local = new Date(now.getTime() + offset * 3_600_000).toISOString().slice(0, 10);
      expect(isNearServerDate(local, now), `UTC${offset} at ${h}:30`).toBe(true);
    }
  }
});
```

`route.test.ts`: the existing tests use the fixed day 2026-12-28, so set the clock with `vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T12:00:00Z") })` before each test and restore it after. Mock `next/server`'s `after` to run its callback at once, and `@/lib/metrics/recorder` so that `getTelemetry` returns `telemetry`, a variable each test starts with as `{ record: vi.fn() }`. New tests:

```ts
test("POST refuses a day too far from the server's, and counts nothing", async () => {
  for (const day of ["2026-12-26", "2026-12-30"]) {
    const q = puzzleFor(day, 1)!;
    const res = await post({ ...turn, day, hanja: q.hanja, prompt: q.gloss, guess: q.word, answered: false });
    expect(res.status, day).toBe(422);
  }
  expect(telemetry!.record).not.toHaveBeenCalled();
});

test("a date too far away is refused as such even when its puzzle has changed", async () => {
  expect((await post({ ...turn, day: "2026-12-26" })).status).toBe(422);
});

test("POST records what an attempt did, under the player's day", async () => {
  const day = "2026-12-27";
  const q = puzzleFor(day, 1)!;
  await post({ ...turn, day, hanja: q.hanja, prompt: q.gloss, guess: q.word, answered: false });
  expect(vi.mocked(telemetry!.record).mock.calls.map(([e]) => e)).toEqual([
    { type: "game", day, field: "plays" },
    { type: "game", day, field: "r1:1" },
  ]);
});

test("POST works without telemetry, and refuses flags that aren't booleans", async () => {
  telemetry = null;
  expect((await post({ ...turn, guess: p.word, answered: false })).status).toBe(200);
  expect((await post({ ...turn, answered: "no" })).status).toBe(400);
  expect((await post({ ...turn, firstTry: 1 })).status).toBe(400);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/lib/daily/pick.test.ts src/app/api/play`
Expected: FAIL: `isNearServerDate` is not a function, far days get 200 or 409, and nothing is recorded.

- [ ] **Step 3: Implement**

`isNearServerDate` compares `dayNumber(day)` with `Math.floor(now.getTime() / 86_400_000)`; a bad date is false. In POST the order is: malformed (400), date (422), changed puzzle (409), judge, `after(() => ...)` recording each of `gameEvents`. Read the bundled guide on `after` first.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/lib/daily src/app/api/play`
Expected: PASS, including the older endpoint tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/daily src/app/api/play
git commit -m "feat(play): refuse attempts for a day that can't be the player's, and record the rest"
```

### Task 3: Send the flags and handle a refused date

**Files:**
- Modify: `src/lib/play/progress.ts`, `src/app/components/play/PlayGame.tsx`
- Test: `src/lib/play/progress.test.ts`

**Interfaces:**
- Consumes: the `PlayRequest` flags (Task 1), status 422 (Task 2).
- Produces: `playFlags(game: Game): { answered: boolean; firstTry: boolean }` in `progress.ts`.

- [ ] **Step 1: Write the failing test**

Build the games with the test file's existing helpers. Cases, by the `tries` of each round:

| Round 1 | Round 2 | `answered` | `firstTry` |
| --- | --- | --- | --- |
| `[]` | not opened | false | false |
| `[null, null]` | not opened | false | false |
| `["친구"]`, not solved | not opened | true | false |
| solved with one try | `[]` | true | true |
| solved after a skip | `[]` | true | false |
| four skips, lost | `[]` | false | false |

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run src/lib/play/progress.test.ts`
Expected: FAIL: `playFlags` is not a function.

- [ ] **Step 3: Implement `playFlags`, and use it in `PlayGame.attempt`**

Spread `playFlags(sent)` into the request body. Handle 422 next to the existing 409 case, inside the same job so that only one request runs at a time:

- `sent.day === today()`: show "Your device's date looks wrong. Correct it, then try again." The attempt isn't used and the game stays as it is.
- Otherwise: show the saved game for today if another tab has one, else load today's round 1. Then show "That game was from another day. Here are today's words."

- [ ] **Step 4: Run the tests, type check and lint**

Run: `npx vitest run src/lib/play`, `npx tsc --noEmit` and `npx eslint .`
Expected: PASS, with no errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/play src/app/components/play
git commit -m "feat(play): offer today's game when an old one is refused"
```

### Task 4: Show the numbers

**Files:**
- Modify: `src/app/metrics/page.tsx`, `README.md`

**Interfaces:**
- Consumes: `Report["game"]` (Task 1).

- [ ] **Step 1: Add the "Daily game" box**

It comes first in the grid and spans both columns, with the page's existing `box` and table styles. Heading "Daily game" with the note "by the player's date"; the line "Plays N · Perfect games N"; then a table with columns 1, 2, 3, 4 (under "Solved in"), Lost, Solved, Avg guesses, and rows Round 1 and Round 2. Solved is a whole percentage, Avg guesses has one decimal, and null shows "—". The table scrolls sideways inside the box if a phone is too narrow for it.

- [ ] **Step 2: Update the README**

- Features line: "nothing about players is stored" becomes "only daily totals are counted (see Usage metrics)".
- Usage metrics: add plays, results per round and perfect games to what is counted, and say that game counts follow the player's date while the rest follow the server's.
- Say that attempts dated more than one day from the server's date are refused, so the server's clock must be right.

- [ ] **Step 3: Check everything in the browser**

There is no Redis on this machine: run a small in-memory stand-in from the scratchpad that speaks the Redis protocol for `HINCRBY`, `HGETALL`, `ZINCRBY`, `ZRANGE` and the client's connection commands. Point a temporary production build at it with a throwaway `METRICS_PASSWORD`, then stop both afterwards. Check:

1. A perfect game gives 1 play, 1 perfect game, and one round solved in 1 for each round. A second game with a skip, a wrong answer and a lost round adds up correctly.
2. A saved game dated three days ago, with an attempt left, is replaced by today's game and its message at the next attempt.
3. With the page's clock set three days off, an attempt shows the message about the date and isn't used up.
4. The box reads well at desktop and phone widths, in light and dark, and shows "—" on a day without games.

- [ ] **Step 4: Run the full checks**

Run: `npx vitest run`, `npx tsc --noEmit`, `npx eslint .` and `npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/metrics README.md
git commit -m "feat(metrics): show the daily game on the metrics page"
```
