import "server-only";
import { createClient } from "redis";
import { dayKey } from "./dates";
import type { MetricEvent } from "./events";
import { summarize, type Report } from "./report";
import { readDays, recordEvent, type RedisLike } from "./store";

export type Telemetry = { record(e: MetricEvent): void; report(days: string[]): Promise<Report> };

type Options = {
  now?: () => Date; // day keys
  clock?: () => number; // monotonic ms, for log throttling
  log?: (msg: string, err: unknown) => void;
  timeoutMs?: number;
};

const LOG_EVERY_MS = 60_000;

/** Throttled logger: at most one line per minute, so a dead Redis doesn't flood the logs. */
function throttled(log: (msg: string, err: unknown) => void, clock: () => number) {
  let last = -Infinity;
  return (msg: string, err: unknown) => {
    const t = clock();
    if (t - last < LOG_EVERY_MS) return;
    last = t;
    log(msg, err);
  };
}

export function createTelemetry(client: RedisLike, opts: Options = {}): Telemetry {
  const now = opts.now ?? (() => new Date());
  const timeoutMs = opts.timeoutMs ?? 3000;
  const warn = throttled(opts.log ?? ((m, e) => console.error(m, e)), opts.clock ?? (() => performance.now()));
  return {
    // Fire-and-forget: never awaited on the request path, never throws into it.
    record(e) {
      try {
        recordEvent(client, dayKey(now()), e).catch((err) => warn("metrics write failed", err));
      } catch (err) {
        warn("metrics write failed", err);
      }
    },
    report(days) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("metrics read timed out")), timeoutMs);
      });
      return Promise.race([readDays(client, days).then((d) => summarize(d)), timeout]).finally(() => clearTimeout(timer));
    },
  };
}

let telemetry: Telemetry | null | undefined;

/** The app's telemetry, or null when REDIS_URL is unset (warned once). */
export function getTelemetry(): Telemetry | null {
  if (telemetry !== undefined) return telemetry;
  const url = process.env.REDIS_URL;
  if (!url) {
    console.warn("REDIS_URL is not set: usage metrics are disabled.");
    return (telemetry = null);
  }
  // No offline queue: while Redis is unreachable, commands fail at once instead of piling up in memory.
  const client = createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 3000 } });
  const warn = throttled((m, e) => console.error(m, e), () => performance.now());
  client.on("error", (err) => warn("redis connection error", err)); // without a listener node-redis crashes the process
  client.connect().catch((err) => warn("redis connect failed", err));
  return (telemetry = createTelemetry(client));
}
