// Downloads a pinned Unihan release and writes data/hanja.json.
// Run: npx tsx scripts/build-hanja.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { parseUnihanReadings } from "../src/lib/hanja/unihan.ts";

const VERSION = "17.0.0";
const url = `https://www.unicode.org/Public/${VERSION}/ucd/Unihan.zip`;
const res = await fetch(url);
if (!res.ok) throw new Error(`${url} -> ${res.status}`);
const files = unzipSync(new Uint8Array(await res.arrayBuffer()), {
  filter: (f) => f.name === "Unihan_Readings.txt",
});
const text = strFromU8(files["Unihan_Readings.txt"]);
const table = parseUnihanReadings(text);
mkdirSync("data", { recursive: true });
writeFileSync("data/hanja.json", JSON.stringify(table));
console.log(`Unihan ${VERSION}: ${Object.keys(table).length} characters`);
