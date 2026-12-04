import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parseSearchResponse } from "@/lib/krdict/parse";
import { alignWord } from "./align";

// Every real krdict entry with a Hanja origin should align (not fall back).
test("all recorded fixture entries align", () => {
  const dir = join(__dirname, "..", "krdict", "__fixtures__");
  const failures: string[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".xml") && !f.startsWith("error"))) {
    for (const e of parseSearchResponse(readFileSync(join(dir, f), "utf8")).entries) {
      if (e.origin && /\p{Script=Han}/u.test(e.origin) && !alignWord(e.word, e.origin).aligned) {
        failures.push(`${e.word} ${e.origin}`);
      }
    }
  }
  expect(failures).toEqual([]);
});
