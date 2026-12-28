// Builds data/play.json, the puzzles of the daily game: one shuffled list per round. The words come from krdict's
// full export: see krdict-export.ts.
// Run: npx tsx scripts/build-play.mts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { shuffle } from "../src/lib/daily/select";
import { buildPuzzles } from "../src/lib/play/puzzles";
import { exportedWords } from "./krdict-export";

const SEED = 20261228;

const rounds = buildPuzzles(await exportedWords()).map((puzzles, i) => shuffle(puzzles, SEED + i));
// One puzzle per line keeps diffs readable when the lists are regenerated.
const lists = rounds.map((r) => `[\n${r.map((p) => JSON.stringify(p)).join(",\n")}\n]`);
writeFileSync(join("data", "play.json"), `{"rounds":[\n${lists.join(",\n")}\n]}\n`);
console.log(rounds.map((r, i) => `round ${i + 1}: ${r.length} puzzles`).join(", "));
