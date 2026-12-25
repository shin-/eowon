import type { DictEntry } from "../krdict/types";

/** One word from krdict's full XML export, with what the search API leaves out. */
export type ExportEntry = DictEntry & { level: string; examples: string[] };

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
/** Decodes twice: the export escapes some text two times over (&amp;quot;). */
const decode = (s: string) => {
  const once = (t: string) => t.replace(/&(amp|quot|apos|lt|gt);/g, (_, name: string) => ENTITIES[name]);
  return once(once(s)).trim();
};

const feat = (xml: string, att: string) => decode(new RegExp(`<feat att="${att}" val="([^"]*)"`).exec(xml)?.[1] ?? "");

/** The words (not idioms, proverbs or grammar patterns) in one file of the export. */
export function parseExport(xml: string): ExportEntry[] {
  return xml.split("<LexicalEntry ").slice(1).flatMap((item) => {
    const [head, ...senses] = item.split("<Sense ");
    if (feat(head, "lexicalUnit") !== "단어") return [];
    const english = senses.map((s) => feat(s.split("<Equivalent>").find((e) => feat(e, "language") === "영어") ?? "", "lemma"));
    return [{
      id: /val="(\d+)"/.exec(head)?.[1] ?? "",
      word: feat(head, "writtenForm"),
      supNo: Number(feat(head, "homonym_number")) || 0,
      origin: feat(head, "origin") || null,
      pos: feat(head, "partOfSpeech"),
      glosses: english.filter((g) => g && g !== "(no equivalent expression)"),
      level: feat(head, "vocabularyLevel"),
      examples: [...item.matchAll(/<feat att="example" val="([^"]*)"/g)].map((m) => decode(m[1])),
    }];
  });
}

/** Syllables 하다 and 되다 turn into when conjugated: 출발하다 is written 출발해, 출발했다, 출발한… */
const CONJUGATED: [RegExp, string][] = [[/하다$/, "하해했한할합함"], [/되다$/, "되돼됐된될됩됨"]];

/** How a headword can begin in running text. */
function stems(word: string): string[] {
  for (const [ending, syllables] of CONJUGATED) {
    if (word.length > 2 && ending.test(word)) return Array.from(syllables, (s) => word.replace(ending, s));
  }
  return [word.length > 1 ? word.replace(/다$/, "") : word];
}

/**
 * How often each headword appears in the dictionary's example sentences, as a measure of everyday use.
 * Each written word counts toward the longest headword it starts with, so 세상이 is 세상 and particles
 * don't matter. A headword's own examples are left out: every entry has some, however rare the word.
 * Homographs share a count; sortByUsage() decides who gets it.
 */
export function countUsage(entries: { word: string; examples: string[] }[]): Map<string, number> {
  const headwords = new Map<string, string>();
  for (const { word } of entries) {
    // A headword spelled exactly like the stem (출발) wins over a verb that shortens to it.
    for (const stem of stems(word)) if (!headwords.has(stem) || stem === word) headwords.set(stem, word);
  }
  const usage = new Map<string, number>();
  for (const { word: own, examples } of entries) {
    for (const written of examples.join(" ").match(/[가-힣]+/g) ?? []) {
      for (let n = written.length; n > 0; n--) {
        const word = headwords.get(written.slice(0, n));
        if (!word) continue;
        if (word !== own) usage.set(word, (usage.get(word) ?? 0) + 1);
        break;
      }
    }
  }
  return usage;
}

/**
 * The entries of each level (easiest first), most used first. Homographs share one count, so only the easiest
 * gets it: 축구 "soccer" must not lift 축구 "idiot" to the top of its list.
 */
export function sortByUsage<T extends { word: string; level: string; examples: string[] }>(entries: T[], levels: string[]): T[][] {
  const usage = countUsage(entries);
  const rank = (e: T) => (levels.indexOf(e.level) + levels.length + 1) % (levels.length + 1); // ungraded comes last
  const easiest = new Map<string, number>();
  for (const e of entries) easiest.set(e.word, Math.min(easiest.get(e.word) ?? Infinity, rank(e)));
  const used = (e: T) => (rank(e) === easiest.get(e.word) ? (usage.get(e.word) ?? 0) : 0);
  return levels.map((level) => entries.filter((e) => e.level === level).sort((a, b) => used(b) - used(a)));
}
