"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dayKey } from "@/lib/day";
import { applyReply, clearGame, GAME_KEY, isAhead, isFinished, isLocalHost, isOver, loadGame, openRound, playFlags, saveGame, type Game } from "@/lib/play/progress";
import { type PlayReply, type PlayRequest, type PuzzleView } from "@/lib/play/types";
import { RoundPlay } from "./RoundPlay";
import { RoundSummary } from "./RoundSummary";

const TIMEOUT_MS = 10_000;
/** After a reply, a second click on Skip within this time is taken for a double click, not another skip. */
const SKIP_PAUSE_MS = 500;
const today = () => dayKey(new Date());

/** The daily game. The server judges each attempt; the game itself lives here and in local storage. */
export function PlayGame() {
  const [game, setGame] = useState<Game | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The latest game and whether a request is running, readable between renders: a double click must not send twice. */
  const current = useRef<Game | null>(null);
  const running = useRef(false);
  const repliedAt = useRef(0);
  /** True once the player has acted, so focus moves with the game but isn't taken when the page opens. */
  const [acted, setActed] = useState(false);

  const show = useCallback((next: Game) => {
    current.current = next;
    setGame(next);
  }, []);

  /** Runs one request at a time. */
  const run = useCallback(async (job: () => Promise<void>, failure: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await job();
    } catch {
      setProblem(failure);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const loadRound = useCallback(
    async (base: Game) => {
      const before = current.current;
      const res = await fetch(`/api/play?date=${base.day}&round=${base.rounds.length + 1}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = openRound(base, (await res.json()) as PuzzleView);
      if (current.current !== before) return; // another tab played on meanwhile
      saveGame(next);
      show(next);
    },
    [show],
  );

  const begin = useCallback(() => {
    const day = today();
    const saved = loadGame(day);
    if (saved) show(saved);
    else void run(() => loadRound({ day, rounds: [] }), "Couldn't load today's words.");
  }, [loadRound, run, show]);

  useEffect(() => {
    queueMicrotask(begin); // local storage can only be read after mount
    // A tab left open overnight gets the new words, but never loses a game in progress.
    const onReturn = () => {
      const g = current.current;
      if (document.visibilityState === "visible" && g && isFinished(g) && g.day !== today()) begin();
    };
    const onStorage = (e: StorageEvent) => {
      const g = current.current;
      if (e.key !== GAME_KEY || !g) return;
      const saved = loadGame(g.day);
      if (saved && isAhead(saved, g)) show(saved);
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("storage", onStorage);
    };
  }, [begin, show]);

  function attempt(guess: string | null) {
    const sent = current.current;
    const round = sent?.rounds.at(-1);
    if (!sent || !round || isOver(round)) return;
    if (guess === null && performance.now() - repliedAt.current < SKIP_PAUSE_MS) return;
    setActed(true);
    void run(async () => {
      const body: PlayRequest = {
        day: sent.day, round: sent.rounds.length, attempt: round.tries.length + 1,
        hanja: round.puzzle.hanja, prompt: round.puzzle.prompt, guess, ...playFlags(sent),
      };
      const res = await fetch("/api/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 409) {
        // The word list was updated since this round was opened: start the round again with its new word.
        await loadRound({ ...sent, rounds: sent.rounds.slice(0, -1) });
        repliedAt.current = performance.now();
        setProblem("Today's word has changed, so this round starts again.");
        return;
      }
      if (res.status === 422) {
        // The server only accepts days that are today somewhere, so sending this again can't work.
        const day = today();
        if (sent.day === day) {
          setProblem("Your device's date looks wrong. Correct it, then try again.");
          return;
        }
        const saved = loadGame(day);
        if (saved) show(saved);
        else await loadRound({ day, rounds: [] });
        repliedAt.current = performance.now();
        setProblem(`That game was from another day. ${saved && isFinished(saved) ? "You've already played today's." : "Here are today's words."}`);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reply = (await res.json()) as PlayReply;
      if (current.current !== sent) return; // another tab played on meanwhile
      const next = applyReply(sent, guess, reply);
      saveGame(next);
      show(next);
      repliedAt.current = performance.now();
    }, "Couldn't check your answer. Try again: this attempt hasn't been used.");
  }

  function openNext() {
    const g = current.current;
    if (!g) return;
    setActed(true);
    const saved = loadGame(g.day);
    if (saved && isAhead(saved, g)) return show(saved);
    void run(() => loadRound(g), "Couldn't load the next word. Try again.");
  }

  function reset() {
    clearGame();
    current.current = null;
    setGame(null);
    setActed(false);
    begin();
  }

  if (!game) {
    return (
      <p role="status" className="min-h-[24rem] text-sm text-stone-600 dark:text-stone-400">
        {problem ?? "Loading…"}{" "}
        {problem && (
          <button type="button" className="underline" onClick={begin}>
            Retry
          </button>
        )}
      </p>
    );
  }

  const last = game.rounds.length - 1;
  const finished = isFinished(game);
  return (
    <div className="flex flex-col gap-6">
      {game.rounds.map((round, i) =>
        isOver(round) ? (
          <RoundSummary key={i} number={i + 1} round={round} focus={acted && i === last} />
        ) : (
          <RoundPlay
            // A changed word (same round, new puzzle) must not keep the old input.
            key={`${i}:${round.puzzle.hanja}:${round.puzzle.prompt}`}
            number={i + 1}
            round={round}
            busy={busy}
            problem={problem}
            focus={acted}
            onAttempt={attempt}
          />
        ),
      )}
      {!finished && isOver(game.rounds[last]) && (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={openNext}
            disabled={busy}
            className="rounded-lg bg-stone-800 px-5 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-60 dark:bg-stone-200 dark:text-stone-900 dark:hover:bg-stone-300"
          >
            Round {last + 2}: advanced word
          </button>
          {problem && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{problem}</p>}
        </div>
      )}
      {finished && problem && <p role="alert" className="text-center text-sm text-red-700 dark:text-red-400">{problem}</p>}
      {finished && <p className="text-center text-stone-700 dark:text-stone-300">Come back tomorrow for two new words.</p>}
      {/* The server never renders this: there is no game until the page has loaded. */}
      {isLocalHost(window.location.hostname) && (
        <button type="button" onClick={reset} disabled={busy} className="self-center text-xs text-stone-600 underline disabled:opacity-60 dark:text-stone-400">
          Reset game (localhost only)
        </button>
      )}
    </div>
  );
}
