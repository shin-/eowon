export type HanjaInfo = { ko: string[]; en?: string };
export type HanjaTable = Record<string, HanjaInfo>;

/** Parse Unihan_Readings.txt, keeping only characters that have a Korean (kHangul) reading. */
export function parseUnihanReadings(text: string): HanjaTable {
  const ko = new Map<string, string[]>();
  const en = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const [cp, field, value] = line.split("\t");
    if (!cp?.startsWith("U+") || value === undefined) continue;
    const char = String.fromCodePoint(parseInt(cp.slice(2), 16));
    if (field === "kHangul") {
      const readings = value.split(/\s+/).map((v) => v.split(":")[0]).filter(Boolean);
      ko.set(char, [...new Set(readings)]);
    } else if (field === "kDefinition") {
      en.set(char, value);
    }
  }
  const table: HanjaTable = {};
  for (const [char, readings] of ko) {
    const def = en.get(char);
    table[char] = def === undefined ? { ko: readings } : { ko: readings, en: def };
  }
  return table;
}
