import { after } from "next/server";
import { isNearServerDate } from "@/lib/daily/pick";
import { gameEvents } from "@/lib/metrics/events";
import { getTelemetry } from "@/lib/metrics/recorder";
import { puzzleFor } from "@/lib/play/data";
import { judge, viewOf } from "@/lib/play/game";
import { ATTEMPTS, type PlayRequest } from "@/lib/play/types";

const noStore = { headers: { "Cache-Control": "no-store" } };
const isFlag = (v: unknown) => v === undefined || typeof v === "boolean";
const invalid = () => Response.json({ error: "Invalid request" }, { status: 400 });

/** The puzzle for a round of the visitor's own calendar date (YYYY-MM-DD), without its answer. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const puzzle = puzzleFor(params.get("date") ?? "", Number(params.get("round")));
  if (!puzzle) return invalid();
  return Response.json(viewOf(puzzle), noStore);
}

/** Judges one attempt. Nothing is stored here: the browser keeps the game and says which attempt this is. */
export async function POST(request: Request) {
  let body: Partial<PlayRequest> | null;
  try {
    body = await request.json();
  } catch {
    return invalid();
  }
  const { day, round, attempt, hanja, prompt, guess, answered, firstTry } = body ?? {};
  if (typeof day !== "string" || typeof round !== "number") return invalid();
  if (typeof attempt !== "number" || !Number.isInteger(attempt) || attempt < 1 || attempt > ATTEMPTS) return invalid();
  if (guess !== null && (typeof guess !== "string" || !/^[가-힣]{1,10}$/.test(guess.normalize("NFC")))) return invalid();
  if (!isFlag(answered) || !isFlag(firstTry)) return invalid();
  const puzzle = puzzleFor(day, round);
  if (!puzzle) return invalid();
  // No time zone is this far off: an old game left open, or a wrong clock.
  if (!isNearServerDate(day, new Date())) return Response.json({ error: "Date out of range" }, { status: 422 });
  // The list was regenerated since this player's puzzle was loaded.
  if (hanja !== puzzle.hanja || prompt !== puzzle.gloss) return Response.json({ error: "Puzzle changed" }, { status: 409 });
  const reply = judge(puzzle, attempt, guess);
  after(() => gameEvents({ day, round, attempt, guess, answered, firstTry }, reply).forEach((e) => getTelemetry()?.record(e)));
  return Response.json(reply, noStore);
}
