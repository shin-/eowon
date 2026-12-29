import { expect, test } from "vitest";
import { getDaily } from "@/lib/daily/data";
import { dayKey } from "@/lib/day";
import { puzzleFor } from "@/lib/play/data";
import { GET, POST } from "./route";

const DAY = "2026-12-28";
const get = (qs: string) => GET(new Request(`http://localhost/api/play?${qs}`));
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/play", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const p = puzzleFor(DAY, 1)!;
const turn = { day: DAY, round: 1, attempt: 1, hanja: p.hanja, prompt: p.gloss, guess: null as unknown };

test("GET gives the puzzle without the answer", async () => {
  const res = await get(`date=${DAY}&round=1`);
  expect(res.status).toBe(200);
  // Cached, a puzzle that has since changed would come straight back after a 409.
  expect(res.headers.get("cache-control")).toBe("no-store");
  const text = await res.text();
  expect(Object.keys(JSON.parse(text)).sort()).toEqual(["hanja", "meaning", "prompt", "reading", "sounds"]);
  expect(text).not.toContain(p.word);
});

test("GET refuses a bad date or round", async () => {
  for (const qs of ["", "date=2026-02-30&round=1", `date=${DAY}`, `date=${DAY}&round=0`, `date=${DAY}&round=3`, `date=${DAY}&round=1.5`]) {
    expect((await get(qs)).status, qs).toBe(400);
  }
});

test("POST judges a guess and is never cached", async () => {
  const win = await post({ ...turn, guess: p.word });
  expect(win.headers.get("cache-control")).toBe("no-store");
  expect(await win.json()).toMatchObject({ correct: true, solution: { word: p.word } });
  expect(await (await post(turn)).json()).toMatchObject({ correct: false, solution: null });
});

test("POST accepts decomposed Hangul", async () => {
  expect(await (await post({ ...turn, guess: p.word.normalize("NFD") })).json()).toMatchObject({ correct: true });
});

test("POST refuses malformed requests", async () => {
  const bad: unknown[] = [
    "{nope", "null", "[]", { ...turn, day: "today" }, { ...turn, round: 3 }, { ...turn, attempt: 0 }, { ...turn, attempt: 5 }, { ...turn, attempt: "1" },
    { ...turn, guess: "" }, { ...turn, guess: "abc" }, { ...turn, guess: "친ㅈ" }, { ...turn, guess: "가".repeat(11) }, { ...turn, guess: 5 },
    { day: DAY, round: 1, attempt: 1, hanja: p.hanja, prompt: p.gloss },
  ];
  for (const body of bad) expect((await post(body)).status, JSON.stringify(body)).toBe(400);
});

test("POST says so when the player's puzzle is no longer that day's", async () => {
  expect((await post({ ...turn, prompt: "something else" })).status).toBe(409);
  expect((await post({ ...turn, hanja: "犬" })).status).toBe(409);
});

test("rounds never share a Hanja or give away the Hanja of the day, over 400 days", () => {
  for (let i = 0; i < 400; i++) {
    const day = dayKey(new Date(2026, 11, 28 + i));
    const daily = getDaily(day)!;
    const [one, two] = [puzzleFor(day, 1)!, puzzleFor(day, 2)!];
    expect(one.hanja, day).not.toBe(two.hanja);
    for (const q of [one, two]) {
      expect(q.hanja, day).not.toBe(daily.hanja);
      expect(daily.words.map((w) => w.word), day).not.toContain(q.word);
    }
  }
});
