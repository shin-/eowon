import { alignWord } from "../breakdown/align";
import { EXCLUDED, GLOSSES } from "../daily/curated";
import { countUsage, type ExportEntry } from "../daily/export";
import { cleanMeaning } from "../daily/select";
import { lookupHanja } from "../hanja/data";

/** One round: write `word` from one of its Hanja and its translation. Alternates are also right. */
export type Puzzle = { hanja: string; word: string; origin: string; gloss: string; alternates: string[] };

/** Advanced words used less than this in the dictionary's example sentences are too obscure to guess. */
export const MIN_USES = 11;
/** Past this many other right answers the prompt is too vague. */
export const MAX_ALTERNATES = 6;

/** Fine to look up, but not to meet in a lighthearted game. */
const NOT_FUN = new Set(["자살 自殺", "성기 性器", "성범죄 性犯罪", "거세 去勢", "나신 裸身"]);

const HANJA_ONLY = /^\p{Script=Han}{2,4}$/u;
const HANGUL_ONLY = /^[가-힣]+$/;
const VERB_FORM = /(?:하다|되다|시키다)$/;

const INITIALS = "g kk n d tt r m b pp s ss  j jj ch k t p h".split(" ");
const VOWELS = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" ");
const FINALS = " k k k n n n t l k m l l l p l m p p t t ng t t k t p t".split(" ");

/** Revised Romanization, syllable by syllable. */
function romanize(word: string): string {
  return Array.from(word, (c) => {
    const n = c.charCodeAt(0) - 0xac00;
    return INITIALS[Math.floor(n / 588)] + VOWELS[Math.floor((n % 588) / 28)] + FINALS[n % 28];
  }).join("");
}

/** The gloss without the parts that give the answer away by its sound ("hanjeongsik", "Namsan Mountain"). */
function withoutSound(gloss: string, word: string): string {
  const sound = romanize(word);
  const tells = (p: string) => p.toLowerCase().replace(/-/g, "").split(/[^a-z]+/).includes(sound);
  return gloss.split(";").map((p) => p.trim()).filter((p) => p && !tells(p)).join("; ");
}

const translations = (gloss: string) =>
  gloss.split(";").map((p) => p.trim().toLowerCase().replace(/^(?:being|to|an?|the) /, "")).filter(Boolean);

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
    const gloss = withoutSound(GLOSSES[key(e)] ?? e.glosses[0] ?? "", e.word);
    if (!gloss) continue;

    const { word, origin } = e;
    const choices = Array.from(origin)
      .filter((h) => origin.split(h).length === 2 && cleanMeaning(lookupHanja(h)?.en))
      .map((hanja) => ({ hanja, word, origin, gloss, alternates: alternates(word, hanja, gloss) }))
      .filter((p) => p.alternates.length <= MAX_ALTERNATES);
    if (choices.length === 0) continue;
    seen.add(key(e));
    // Any fixed rule works; this one doesn't always favor the first character.
    const sum = Array.from(word).reduce((n, c) => n + c.charCodeAt(0), 0);
    rounds[round].push(choices[sum % choices.length]);
  }
  return rounds;
}
