"use client";

import { useEffect, useRef, useState } from "react";
import { PALETTE } from "@/lib/palette";
import { checkGuess, type RoundState } from "@/lib/play/progress";
import { ATTEMPTS, ROUNDS, type Hint } from "@/lib/play/types";

/** The given Hanja's color, here and in the summary. */
const TINT = PALETTE[0];

function describe(hint: Hint, reading: string): string {
  if (!hint) return "No hint yet.";
  const cells = hint.map((c) => (c === "" ? "blank" : c === reading ? c : /[ㄱ-ㅎ]/.test(c) ? `starts with ${c}` : c));
  const count = `${hint.length} syllables`;
  return hint.some(Boolean) ? `${count}: ${cells.join(", ")}.` : `${count}.`;
}

export function RoundPlay({
  number,
  round,
  busy,
  problem,
  focus,
  onAttempt,
}: {
  number: number;
  round: RoundState;
  busy: boolean;
  problem: string | null;
  focus: boolean;
  onAttempt: (guess: string | null) => void;
}) {
  const { puzzle, tries, hint } = round;
  const [value, setValue] = useState("");
  const [slip, setSlip] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const attempt = tries.length + 1;

  // After each attempt, ready for the next one: an empty, focused box. Anything typed while waiting is kept.
  const [sent, setSent] = useState("");
  const [seen, setSeen] = useState(tries.length);
  if (seen !== tries.length) {
    setSeen(tries.length);
    if (value === sent) setValue("");
    setSlip(null);
  }
  useEffect(() => {
    if (focus && !busy) input.current?.focus();
  }, [focus, busy, tries.length]);

  function guess() {
    const checked = checkGuess(value, tries, puzzle);
    if ("problem" in checked) {
      setSlip(checked.problem);
      input.current?.focus();
      return;
    }
    submit(checked.guess);
  }

  function submit(answer: string | null) {
    setSlip(null);
    setSent(value);
    onAttempt(answer);
  }

  const last = tries.at(-1);
  const outcome = tries.length === 0 ? "" : last === null ? "Skipped. " : `${last} isn't it. `;
  const message = slip ?? problem;

  return (
    <section
      aria-labelledby={`round-${number}`}
      className="flex flex-col items-center gap-5 rounded-xl border border-stone-200 bg-white p-5 text-center dark:border-stone-800 dark:bg-stone-950"
    >
      <div className="flex w-full justify-between text-sm text-stone-600 dark:text-stone-400">
        <h2 id={`round-${number}`} className="font-medium">
          Round {number} of {ROUNDS}
        </h2>
        <p>
          Attempt {attempt} of {ATTEMPTS}
        </p>
      </div>

      <div id="play-hanja" className="flex flex-col items-center gap-2">
        <p lang="ko" className={`font-hanja text-8xl leading-none ${TINT}`}>
          {puzzle.hanja}
        </p>
        <p lang="ko" className={`text-2xl ${TINT}`}>
          {puzzle.reading}
        </p>
        <p className="text-sm text-stone-600 dark:text-stone-400">{puzzle.meaning}</p>
      </div>

      <p id="play-prompt" className="text-lg">
        Using this character, write <strong>“{puzzle.prompt}”</strong>
      </p>

      <div className="flex min-h-14 items-center justify-center gap-2">
        {hint ? (
          hint.map((cell, i) => (
            <span
              key={i}
              aria-hidden
              className={`flex size-14 items-center justify-center rounded-lg border text-2xl ${
                cell === puzzle.reading ? `border-stone-500 ${TINT}` : "border-stone-300 text-stone-500 dark:border-stone-700 dark:text-stone-400"
              }`}
            >
              {cell}
            </span>
          ))
        ) : (
          <span aria-hidden className="text-sm text-stone-600 dark:text-stone-400">
            Each miss or skip brings a hint.
          </span>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {outcome}
        {describe(hint, puzzle.reading)}
      </p>

      <form
        className="flex w-full max-w-md flex-wrap justify-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          guess();
        }}
      >
        <input
          ref={input}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSlip(null);
          }}
          onKeyDown={(e) => {
            // While a syllable is being composed, Enter only finishes it. keyCode 229 is how Safari says so.
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
          aria-label="Your answer in Hangul"
          aria-describedby="play-hanja play-prompt play-message"
          aria-invalid={slip !== null}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          lang="ko"
          className="min-w-0 flex-1 basis-40 rounded-lg border border-stone-300 bg-white px-4 py-2 text-lg outline-none focus:border-stone-500 dark:border-stone-700 dark:bg-stone-900"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-stone-800 px-5 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-60 dark:bg-stone-200 dark:text-stone-900 dark:hover:bg-stone-300"
        >
          Guess
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => submit(null)}
          className="rounded-lg border border-stone-300 px-4 py-2 hover:border-stone-500 disabled:opacity-60 dark:border-stone-700"
        >
          {attempt < ATTEMPTS ? "Skip" : "Show answer"}
        </button>
      </form>
      <p id="play-message" role="alert" className="min-h-5 text-sm text-red-700 dark:text-red-400">
        {message}
      </p>

      {tries.length > 0 && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Earlier tries: {tries.map((t) => t ?? "skipped").join(" · ")}
        </p>
      )}
    </section>
  );
}
