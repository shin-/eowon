import { lookupHanja, shortGloss } from "@/lib/hanja/data";

export type Segment =
  | { kind: "hanja"; char: string; syllable: string; dictReading?: string; gloss?: string }
  | { kind: "native"; text: string };

export type Breakdown = { aligned: true; segments: Segment[] } | { aligned: false; hanja: string };

const HAN = /\p{Script=Han}/u;
const HANGUL = /\p{Script=Hangul}/u;

const SYLLABLE_BASE = 0xac00;
const SYLLABLE_LAST = 0xd7a3;
const INITIAL_N = 2; // ㄴ
const INITIAL_R = 5; // ㄹ
const INITIAL_NG = 11; // ㅇ
// Medial vowels that trigger the initial-sound rule's ㅇ form: ㅑ ㅒ ㅕ ㅖ ㅛ ㅠ ㅣ
const I_OR_Y_VOWELS = new Set([2, 3, 6, 7, 12, 17, 20]);

function decompose(syllable: string) {
  const code = syllable.codePointAt(0)! - SYLLABLE_BASE;
  return { initial: Math.floor(code / 588), medial: Math.floor((code % 588) / 28), final: code % 28 };
}

function compose(initial: number, medial: number, final: number) {
  return String.fromCodePoint(SYLLABLE_BASE + initial * 588 + medial * 28 + final);
}

function isSyllable(s: string) {
  const c = s.codePointAt(0) ?? 0;
  return c >= SYLLABLE_BASE && c <= SYLLABLE_LAST;
}

/** `reading` after the initial-sound rule (두음 법칙: 녀→여, 리→이, 로→노; also covers 률→율 after vowels), or null if unaffected. */
export function initialForm(reading: string): string | null {
  if (!isSyllable(reading)) return null;
  const { initial, medial, final } = decompose(reading);
  const iy = I_OR_Y_VOWELS.has(medial);
  let shifted: number | null = null;
  if (initial === INITIAL_R) shifted = iy ? INITIAL_NG : INITIAL_N;
  else if (initial === INITIAL_N && iy) shifted = INITIAL_NG;
  return shifted === null ? null : compose(shifted, medial, final);
}

/** True if `syllable` is `reading` as written, or after the initial-sound rule. */
export function matchesReading(syllable: string, reading: string): boolean {
  return syllable === reading || initialForm(reading) === syllable;
}

/** Pair each Hanja in `origin` with its syllable in `word`; fall back to the whole string when unsure. */
export function alignWord(word: string, origin: string): Breakdown {
  const src = Array.from(origin).filter((c) => HAN.test(c) || HANGUL.test(c));
  const dst = Array.from(word).filter((c) => !/\s/.test(c));
  const fallback: Breakdown = { aligned: false, hanja: src.join("") };
  const segments: Segment[] = [];

  let i = 0;
  let j = 0;
  while (i < src.length) {
    if (HAN.test(src[i])) {
      const char = src[i];
      const syllable = dst[j];
      if (syllable === undefined || !isSyllable(syllable)) return fallback;
      const info = lookupHanja(char);
      const readings = info?.ko ?? [];
      // Unihan often lists both forms (女: 녀, 여). Prefer showing the base reading the
      // syllable derives from, so the learner sees 여 (녀).
      const dictReading = readings.find((r) => r !== syllable && matchesReading(syllable, r));
      if (readings.length > 0 && !readings.includes(syllable) && dictReading === undefined) return fallback;
      const gloss = shortGloss(info?.en);
      segments.push({
        kind: "hanja",
        char,
        syllable,
        ...(dictReading !== undefined && { dictReading }),
        ...(gloss !== undefined && { gloss }),
      });
      i++;
      j++;
    } else {
      let text = "";
      while (i < src.length && !HAN.test(src[i])) text += src[i++];
      const run = Array.from(text);
      if (dst.slice(j, j + run.length).join("") !== text) return fallback;
      segments.push({ kind: "native", text });
      j += run.length;
    }
  }
  if (j !== dst.length) return fallback;
  return { aligned: true, segments };
}

/**
 * Breakdowns for every alternative spelling in a krdict origin. krdict separates
 * alternatives with "/" (어원: 語源/語原). Parts without Hanja are skipped, so a
 * purely native or foreign origin gives an empty list.
 */
export function alignOrigins(word: string, origin: string | null): Breakdown[] {
  if (!origin) return [];
  return origin
    .split("/")
    .map((part) => part.trim())
    .filter((part) => HAN.test(part))
    .map((part) => alignWord(word, part));
}

/**
 * For each code point of `word`, the Hanja it is paired with in `b`, or null
 * (native text, whitespace, or any position when `b` is unaligned).
 */
export function hanjaAtWordPositions(word: string, b: Breakdown): (string | null)[] {
  const chars = Array.from(word);
  const result: (string | null)[] = chars.map(() => null);
  if (!b.aligned) return result;
  let j = 0;
  const next = () => {
    while (j < chars.length && /\s/.test(chars[j])) j++;
    return j++;
  };
  for (const s of b.segments) {
    if (s.kind === "hanja") result[next()] = s.char;
    else for (let k = Array.from(s.text).length; k > 0; k--) next();
  }
  return result;
}
