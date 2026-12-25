import { expect, test, vi } from "vitest";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
const get = (qs: string) => GET(new Request(`http://localhost/api/daily${qs}`));

test("one entry per date, the same for everyone that day", async () => {
  const a = await get("?date=2026-12-23");
  expect(a.status).toBe(200);
  const body = await a.json();
  expect(body.hanja).toHaveLength(1);
  expect(body.words.length).toBeGreaterThanOrEqual(10);
  expect(await (await get("?date=2026-12-23")).json()).toEqual(body);
  expect((await (await get("?date=2026-12-24")).json()).hanja).not.toBe(body.hanja);
});

test("a missing or impossible date is a 400", async () => {
  for (const qs of ["", "?date=", "?date=2026-02-30", "?date=today"]) expect((await get(qs)).status).toBe(400);
});
