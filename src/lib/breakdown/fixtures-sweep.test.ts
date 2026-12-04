import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parseSearchResponse } from "@/lib/krdict/parse";
import { alignOrigins } from "./align";

// Every real krdict entry with a Hanja origin should align (not fall back).
test("all recorded fixture entries align", () => {
  const dir = join(__dirname, "..", "krdict", "__fixtures__");
  const failures: string[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".xml") && !f.startsWith("error"))) {
    for (const e of parseSearchResponse(readFileSync(join(dir, f), "utf8")).entries) {
      if (alignOrigins(e.word, e.origin).some((b) => !b.aligned)) {
        failures.push(`${e.word} ${e.origin}`);
      }
    }
  }
  expect(failures).toEqual([]);
});
