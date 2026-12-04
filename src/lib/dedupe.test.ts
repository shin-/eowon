import { expect, test } from "vitest";
import { dedupeEntries } from "./dedupe";

const x = (word: string, origin: string | null) => ({ word, origin });

test("keeps the first of entries sharing word and origin", () => {
  expect(dedupeEntries([x("남성적", "男性的"), x("남성적", "男性的"), x("남성", "男性")])).toEqual([
    x("남성적", "男性的"),
    x("남성", "男性"),
  ]);
});

test("a shared seen-set dedupes across pages", () => {
  const seen = new Set<string>();
  dedupeEntries([x("남성적", "男性的")], seen);
  expect(dedupeEntries([x("남성적", "男性的"), x("여성적", "女性的")], seen)).toEqual([x("여성적", "女性的")]);
});
