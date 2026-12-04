import { expect, test } from "vitest";
import { parseUnihanReadings } from "./unihan";
import { lookupHanja, shortGloss } from "./data";

test("parses kHangul and kDefinition, skips chars without kHangul", () => {
  const t = parseUnihanReadings(
    [
      "U+767C\tkDefinition\tissue; dispatch, send out; emit; shoot",
      "U+767C\tkHangul\t발:0E",
      "U+4E00\tkDefinition\tone",
      "# comment",
    ].join("\n"),
  );
  expect(t["發"]).toEqual({ ko: ["발"], en: "issue; dispatch, send out; emit; shoot" });
  expect(t["一"]).toBeUndefined();
});

test("multiple readings are split and deduped", () => {
  const t = parseUnihanReadings("U+5973\tkHangul\t녀:0E 여:N 녀:X");
  expect(t["女"].ko).toEqual(["녀", "여"]);
});

test("handles supplementary-plane code points", () => {
  const t = parseUnihanReadings("U+20000\tkHangul\t을:N");
  expect(t["\u{20000}"]).toEqual({ ko: ["을"] });
});

test("shortGloss keeps first 3 parts", () => {
  expect(shortGloss("issue; dispatch, send out; emit; shoot")).toBe("issue; dispatch, send out; emit");
  expect(shortGloss(undefined)).toBeUndefined();
});

test("real data contains 發 with reading 발", () => {
  expect(lookupHanja("發")?.ko).toContain("발");
  expect(lookupHanja("學")?.en).toMatch(/learn/);
});
