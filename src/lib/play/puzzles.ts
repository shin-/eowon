import { alignWord } from "../breakdown/align";
import { EXCLUDED, GLOSSES } from "../daily/curated";
import { countUsage, type ExportEntry } from "../daily/export";
import { cleanMeaning } from "../daily/select";
import { lookupHanja } from "../hanja/data";
import { NOT_FUN, PROMPTS, TOO_COMMON } from "./prompts";

/** One round: write `word` from one of its Hanja and its translation. Alternates are also right. */
export type Puzzle = { hanja: string; word: string; origin: string; gloss: string; alternates: string[] };

/** Advanced words used less than this in the dictionary's example sentences are too obscure to guess. */
export const MIN_USES = 11;
/** Past this many other right answers the prompt is too vague. */
export const MAX_ALTERNATES = 6;

const HANJA_ONLY = /^\p{Script=Han}{2,4}$/u;
const HANGUL_ONLY = /^[가-힣]+$/;
const VERB_FORM = /(?:하다|되다|시키다)$/;

const INITIALS = "g kk n d tt r m b pp s ss  j jj ch k t p h".split(" ");
const VOWELS = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" ");
const FINALS = " k k k n n n t l k m l l l p l m p p t t ng t t k t p t".split(" ");

/** Romanized syllable by syllable, without the sound changes between them: see `rough`. */
function romanize(word: string): string {
  return Array.from(word, (c) => {
    const n = c.charCodeAt(0) - 0xac00;
    return INITIALS[Math.floor(n / 588)] + VOWELS[Math.floor((n % 588) / 28)] + FINALS[n % 28];
  }).join("");
}

/** Merges the consonants that sound changes and romanization systems swap ("baekil"/"baegil", "sinra"/"silla"). */
const rough = (latin: string) =>
  latin.replace(/ng|[gk]/g, "k").replace(/ch|j/g, "c").replace(/[dt]/g, "t").replace(/[bpm]/g, "p").replace(/[lrn]/g, "n").replace(/(.)\1+/g, "$1");

/** The gloss without the parts that give the answer away by its sound ("hanjeongsik", "Namsan Mountain"). */
function withoutSound(gloss: string, word: string): string {
  // The whole word, or two or more of its syllables in a row ("jeonse deposits" for 전세금).
  const sounds = new Set<string>();
  for (let i = 0; i < word.length; i++) for (let j = i + 2; j <= word.length; j++) sounds.add(rough(romanize(word.slice(i, j))));
  const tells = (p: string) => p.toLowerCase().replace(/-/g, "").split(/[^a-z]+/).some((t) => t && sounds.has(rough(t)));
  return gloss.split(";").map((p) => p.replace(/^[\s*#]+/, "").trim()).filter((p) => p && !tells(p)).join("; ");
}

/** The separate translations in a gloss, in a form that ignores articles and plurals. */
const translations = (gloss: string) =>
  gloss.split(";")
    .map((p) => p.replace(/^[\s*#]+/, "").trim().toLowerCase().replace(/^(?:being|to|an?|the) /, "").replace(/(?<=[a-z]{3})(?<!s)s$/, ""))
    .filter(Boolean);

const key = (e: ExportEntry) => `${e.word} ${e.origin}`;

/** Puzzles for round 1 (beginner and intermediate words) and round 2 (advanced words in common use). */
export function buildPuzzles(entries: ExportEntry[]): [Puzzle[], Puzzle[]] {
  const usage = countUsage(entries);
  const spellings = new Map<string, Set<string>>();
  /** Possible alternates: words containing each Hanja. */
  const byHanja = new Map<string, ExportEntry[]>();
  for (const e of entries) {
    spellings.set(e.word, (spellings.get(e.word) ?? new Set()).add(e.origin ?? ""));
    if (!e.origin || !HANGUL_ONLY.test(e.word) || VERB_FORM.test(e.word) || EXCLUDED.has(key(e))) continue;
    for (const h of new Set(e.origin)) byHanja.set(h, [...(byHanja.get(h) ?? []), e]);
  }

  const alternates = (word: string, hanja: string, gloss: string) => {
    const wanted = new Set(translations(gloss));
    const same = (byHanja.get(hanja) ?? []).filter(
      (e) => e.word !== word && e.glosses.some((g) => translations(g).some((t) => wanted.has(t))),
    );
    return [...new Set(same.map((e) => e.word))];
  };

  const rounds: [Puzzle[], Puzzle[]] = [[], []];
  const seen = new Set<string>();
  for (const e of entries) {
    const round = e.level === "초급" || e.level === "중급" ? 0 : e.level === "고급" ? 1 : null;
    if (round === null || !e.origin || seen.has(key(e)) || EXCLUDED.has(key(e)) || NOT_FUN.has(key(e))) continue;
    if (!HANJA_ONLY.test(e.origin) || !HANGUL_ONLY.test(e.word) || !alignWord(e.word, e.origin).aligned) continue;
    if (round === 1 && ((usage.get(e.word) ?? 0) < MIN_USES || spellings.get(e.word)!.size > 1)) continue;
    const gloss = withoutSound(PROMPTS[key(e)] ?? GLOSSES[key(e)] ?? e.glosses[0] ?? "", e.word);
    if (!gloss) continue;

    const { word, origin } = e;
    const choices = Array.from(origin)
      .filter((h) => origin.split(h).length === 2 && cleanMeaning(lookupHanja(h)?.en))
      .map((hanja) => ({ hanja, word, origin, gloss, alternates: alternates(word, hanja, gloss) }))
      .filter((p) => p.alternates.length <= MAX_ALTERNATES)
      // Answers have at least two syllables. Dropped only now, so that the lists, and so each day's words, stay the same.
      .map((p) => ({ ...p, alternates: p.alternates.filter((w) => w.length > 1) }));
    // Any fixed rule works; this one doesn't always favor the first character.
    const sum = Array.from(word).reduce((n, c) => n + c.charCodeAt(0), 0);
    const pick = (from: Puzzle[]): Puzzle | undefined => from[sum % from.length];
    let puzzle = pick(choices);
    // Picked again rather than filtered out above, so that words already giving another character keep it.
    if (puzzle && TOO_COMMON.has(puzzle.hanja)) puzzle = pick(choices.filter((p) => !TOO_COMMON.has(p.hanja)));
    if (!puzzle) continue;
    seen.add(key(e));
    rounds[round].push(puzzle);
  }
  return rounds;
}
