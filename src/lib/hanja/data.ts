import table from "../../../data/hanja.json";
import type { HanjaInfo, HanjaTable } from "./unihan";

const hanja = table as HanjaTable;

export function lookupHanja(char: string): HanjaInfo | undefined {
  return Object.hasOwn(hanja, char) ? hanja[char] : undefined;
}

/** First `maxParts` semicolon-separated parts of a Unihan definition. */
export function shortGloss(en: string | undefined, maxParts = 3): string | undefined {
  if (en === undefined) return undefined;
  return en
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, maxParts)
    .join("; ");
}
