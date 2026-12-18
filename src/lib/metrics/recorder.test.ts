import { afterEach, expect, test, vi } from "vitest";
import { fakeRedis } from "./fake-redis";
import { createTelemetry } from "./recorder";
import type { RedisLike } from "./store";

vi.mock("server-only", () => ({}));

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("eowon.telemetry")];
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

const failing = (): RedisLike => ({
  zIncrBy: () => Promise.reject(new Error("down")),
  hIncrBy: () => Promise.reject(new Error("down")),
  zRangeWithScores: () => Promise.reject(new Error("down")),
  hGetAll: () => Promise.reject(new Error("down")),
});

test("record writes to today's local day key", async () => {
  const r = fakeRedis();
  const t = createTelemetry(r, { now: () => new Date(2026, 11, 17, 23, 30) });
  t.record({ type: "search", word: "발전" });
  await vi.waitFor(() => expect(r.data.get("eowon:m:2026-12-17:search")?.get("발전")).toBe(1));
});

test("record never throws or returns a promise, and failures log at most once a minute", async () => {
  let clock = 0;
  const log = vi.fn();
  const t = createTelemetry(failing(), { now: () => new Date(2026, 11, 17), clock: () => clock, log });
  expect(t.record({ type: "search", word: "a" })).toBeUndefined();
  t.record({ type: "search", word: "b" });
  await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(1));
  await new Promise((r) => setTimeout(r, 10));
  expect(log).toHaveBeenCalledTimes(1);
  clock = 61_000;
  t.record({ type: "search", word: "c" });
  await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2));
});

test("record survives a client that throws synchronously", () => {
  const log = vi.fn();
  const bad = { ...fakeRedis(), zIncrBy: () => { throw new Error("sync"); } } as RedisLike;
  const t = createTelemetry(bad, { log });
  expect(() => t.record({ type: "search", word: "a" })).not.toThrow();
  expect(log).toHaveBeenCalledTimes(1);
});

test("report times out instead of hanging", async () => {
  const hanging = { ...fakeRedis(), zRangeWithScores: () => new Promise<never>(() => {}) } as RedisLike;
  const t = createTelemetry(hanging, { timeoutMs: 20 });
  await expect(t.report(["2026-12-17"])).rejects.toThrow("metrics read timed out");
});

test("report summarizes the requested days", async () => {
  const r = fakeRedis();
  const t = createTelemetry(r, { now: () => new Date(2026, 11, 17) });
  t.record({ type: "notfound", word: "없는말" });
  await vi.waitFor(async () => expect((await t.report(["2026-12-17"])).notFound).toBe(1));
});

test("getTelemetry without REDIS_URL is null and warns once", async () => {
  vi.stubEnv("REDIS_URL", "");
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { getTelemetry } = await import("./recorder");
  expect(getTelemetry()).toBeNull();
  expect(getTelemetry()).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
});

test("getTelemetry is one instance per process, even across separate module copies (instrumentation vs page bundles)", async () => {
  vi.stubEnv("REDIS_URL", "");
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  (await import("./recorder")).getTelemetry();
  vi.resetModules();
  (await import("./recorder")).getTelemetry();
  expect(warn).toHaveBeenCalledTimes(1);
});

test("a malformed REDIS_URL disables metrics instead of throwing", async () => {
  vi.stubEnv("REDIS_URL", "localhost:6379");
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  const { getTelemetry } = await import("./recorder");
  expect(() => getTelemetry()).not.toThrow();
  expect(getTelemetry()).toBeNull();
  expect(err).toHaveBeenCalledTimes(1);
});
