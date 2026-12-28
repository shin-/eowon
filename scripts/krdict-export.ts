// krdict's full export (386 MB): a GitHub copy of the official download, pinned to one version and kept in
// node_modules/.cache/krdict-export. Used instead of krdict's API, which blocks repeated requests.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseExport, type ExportEntry } from "../src/lib/daily/export";

const EXPORT = "https://raw.githubusercontent.com/spellcheck-ko/korean-dict-nikl/009b480a924c5c4b7ed83635769da6c519fc7ab3/krdict";
const FILES = 11;
const CACHE = join("node_modules", ".cache", "krdict-export");

export async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function exportedWords(): Promise<ExportEntry[]> {
  mkdirSync(CACHE, { recursive: true });
  const entries: ExportEntry[] = [];
  for (let n = 1; n <= FILES; n++) {
    const name = `${String(n).padStart(3, "0")}.xml`;
    const file = join(CACHE, name);
    if (!existsSync(file)) writeFileSync(file, await download(`${EXPORT}/${name}`));
    for (const e of parseExport(readFileSync(file, "utf8"))) entries.push(e);
  }
  return entries;
}
