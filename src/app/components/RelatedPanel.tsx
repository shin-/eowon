"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { RelatedResult, RelatedRow } from "@/lib/service";
import { dedupeEntries } from "@/lib/dedupe";
import { PALETTE } from "@/lib/palette";
import { Colored } from "./Colored";

type State = { entries: RelatedRow[]; page: number; hasMore: boolean; loading: boolean; error: string | null };
type Props = { hanja: string; sound: string; excludeId: string; color?: number };

const FAILED = "Couldn't load related words.";

async function fetchRelated({ hanja, sound, excludeId }: Props, page: number): Promise<RelatedResult> {
  const params = new URLSearchParams({ hanja, sound, page: String(page), exclude: excludeId });
  let res: Response;
  let body: (RelatedResult & { error?: string }) | null = null;
  try {
    res = await fetch(`/api/related?${params}`);
    body = await res.json();
  } catch {
    throw new Error(FAILED);
  }
  if (!res.ok || !body) throw new Error(body?.error ?? FAILED);
  return body;
}

export function RelatedPanel({ hanja, sound, excludeId, color }: Props) {
  const [state, setState] = useState<State>({ entries: [], page: 0, hasMore: false, loading: true, error: null });

  const fetchPage = useCallback(
    (page: number) =>
      fetchRelated({ hanja, sound, excludeId }, page).then(
        (body) =>
          setState((s) => ({
            entries: page === 1 ? body.entries : dedupeEntries([...s.entries, ...body.entries]),
            page,
            hasMore: body.hasMore,
            loading: false,
            error: null,
          })),
        (err: Error) => setState((s) => ({ ...s, loading: false, error: err.message })),
      ),
    [hanja, sound, excludeId],
  );

  // Initial state is already "loading", so the first page needs no state update before fetching.
  useEffect(() => {
    void fetchPage(1);
  }, [fetchPage]);

  const load = (page: number) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    void fetchPage(page);
  };

  return (
    <section className="mt-4 rounded-lg border border-stone-200 bg-stone-100/60 p-4 dark:border-stone-800 dark:bg-stone-900/60">
      <h3 className="mb-2 font-medium">
        Words with <span className={`font-hanja text-xl ${color === undefined ? "" : PALETTE[color]}`}>{hanja}</span>
      </h3>
      {state.entries.length > 0 && (
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {state.entries.map((e) => (
            <li key={e.id}>
              <Link href={`/?q=${encodeURIComponent(e.word)}`} className="flex flex-wrap items-baseline gap-x-3 py-1.5 hover:underline">
                <span className="text-lg">
                  <Colored text={e.word} positions={e.highlight.word} colorIndex={color} />
                </span>
                <span className="font-hanja text-stone-600 dark:text-stone-400">
                  <Colored text={e.origin ?? ""} positions={e.highlight.origin} colorIndex={color} />
                </span>
                {e.glosses[0] && <span className="text-sm text-stone-600 dark:text-stone-400">— {e.glosses[0]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!state.loading && !state.error && state.entries.length === 0 && (
        <p className="text-sm text-stone-600">No other words found on this page.</p>
      )}
      {state.error && (
        <p className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.error}{" "}
          <button type="button" className="underline" onClick={() => load(state.page + 1)}>
            Retry
          </button>
        </p>
      )}
      {state.loading && <p className="mt-2 text-sm text-stone-500">Loading…</p>}
      {!state.loading && !state.error && state.hasMore && (
        <button
          type="button"
          onClick={() => load(state.page + 1)}
          className="mt-3 rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-white dark:border-stone-700 dark:hover:bg-stone-800"
        >
          View more
        </button>
      )}
    </section>
  );
}
