// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { addToHistory, clearHistory, getHistory } from "./history";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test("newest first, deduped by moving to top", () => {
  addToHistory("학교");
  addToHistory("발전");
  addToHistory("학교");
  expect(getHistory()).toEqual(["학교", "발전"]);
});

test("caps at 50", () => {
  for (let i = 0; i < 60; i++) addToHistory(`w${i}`);
  expect(getHistory()).toHaveLength(50);
  expect(getHistory()[0]).toBe("w59");
});

test("clear", () => {
  addToHistory("a");
  clearHistory();
  expect(getHistory()).toEqual([]);
});

test("corrupt JSON reads as empty", () => {
  localStorage.setItem("eowon:history", "{nope");
  expect(getHistory()).toEqual([]);
});

test("non-array or non-string values read as empty / are dropped", () => {
  localStorage.setItem("eowon:history", JSON.stringify({ a: 1 }));
  expect(getHistory()).toEqual([]);
  localStorage.setItem("eowon:history", JSON.stringify(["학교", 3, null]));
  expect(getHistory()).toEqual(["학교"]);
});

test("storage that throws is ignored", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("denied");
  });
  expect(() => addToHistory("x")).not.toThrow();
  expect(getHistory()).toEqual([]);
});

test("changes dispatch an eowon:history event", () => {
  const seen = vi.fn();
  window.addEventListener("eowon:history", seen);
  addToHistory("a");
  clearHistory();
  window.removeEventListener("eowon:history", seen);
  expect(seen).toHaveBeenCalledTimes(2);
});
