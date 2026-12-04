import { expect, test } from "vitest";
import { normalizeQuery } from "./query";

test("normalizeQuery", () => {
  expect(normalizeQuery("  발전 ")).toBe("발전");
  expect(normalizeQuery(["학교", "x"])).toBe("학교");
  expect(normalizeQuery(undefined)).toBe("");
  expect(normalizeQuery("   ")).toBe("");
});

test("normalizeQuery composes decomposed (NFD) Hangul", () => {
  expect(normalizeQuery("발전".normalize("NFD"))).toBe("발전");
});
