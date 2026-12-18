import { expect, test } from "vitest";
import { KrdictError } from "../krdict/types";
import type { WordResult } from "../service";
import { errorKind, searchEvents } from "./events";

test("errorKind maps krdict codes and unknown errors", () => {
  expect(errorKind(new KrdictError("010"))).toBe("limit");
  expect(errorKind(new KrdictError("020"))).toBe("key");
  expect(errorKind(new KrdictError("021"))).toBe("key");
  expect(errorKind(new KrdictError("network"))).toBe("network");
  expect(errorKind(new KrdictError("parse"))).toBe("parse");
  expect(errorKind(new KrdictError("config"))).toBe("config");
  expect(errorKind(new KrdictError("999"))).toBe("other");
  expect(errorKind(new Error("boom"))).toBe("other");
  expect(errorKind("weird")).toBe("other");
});

const ok: WordResult = { status: "ok", cards: [] };
const notFound: WordResult = { status: "not-found" };
const failed: WordResult = { status: "error", message: "x", error: new KrdictError("010") };

test("searchEvents maps outcomes", () => {
  expect(searchEvents(ok, "발전", undefined)).toEqual([{ type: "search", word: "발전" }]);
  expect(searchEvents(notFound, "없는말", undefined)).toEqual([{ type: "notfound", word: "없는말" }]);
  expect(searchEvents(failed, "발전", undefined)).toEqual([{ type: "error", kind: "limit" }]);
});

test("searches from the metrics page are not counted, but their errors are", () => {
  expect(searchEvents(ok, "발전", "metrics")).toEqual([]);
  expect(searchEvents(notFound, "없는말", "metrics")).toEqual([]);
  expect(searchEvents(failed, "발전", "metrics")).toEqual([{ type: "error", kind: "limit" }]);
});

test("queries longer than 50 code points are not stored as words", () => {
  expect(searchEvents(ok, "가".repeat(51), undefined)).toEqual([]);
  expect(searchEvents(notFound, "가".repeat(50), undefined)).toHaveLength(1);
  expect(searchEvents(ok, "", undefined)).toEqual([]);
});
