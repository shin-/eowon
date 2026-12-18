import "server-only";
import { createCachedDictionary } from "./krdict/cached";
import { createKrdictDictionary } from "./krdict/client";
import { KrdictError, type Dictionary } from "./krdict/types";
import { getTelemetry } from "./metrics/recorder";

const DAY_MS = 24 * 60 * 60 * 1000;

let dictionary: Dictionary | undefined;

/** The app's dictionary: krdict with successful responses cached in memory for a day. */
export function getDictionary(): Dictionary {
  if (!dictionary) {
    const key = process.env.KRDICT_API_KEY;
    if (!key) {
      throw new KrdictError("config", "KRDICT_API_KEY is not set. Add it to .env.local or the container environment.");
    }
    dictionary = createCachedDictionary(createKrdictDictionary(key), {
      ttlMs: DAY_MS,
      maxEntries: 2000,
      onLookup: (kind, hit) => getTelemetry()?.record({ type: "cache", kind, hit }),
    });
  }
  return dictionary;
}
