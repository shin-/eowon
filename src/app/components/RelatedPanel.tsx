"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DictEntry } from "@/lib/krdict/types";

type State = { entries: DictEntry[]; page: number; hasMore: boolean; loading: boolean; error: string | null };

export function RelatedPanel({ hanja, sound, excludeId }: { hanja: string; sound: string; excludeId: string }) {
  const [state, setState] = useState<State>({ entries: [], page: 0, hasMore: false, loading: true, error: null });

  const load = useCallback(
    async (page: number) => {
      setState((s) => ({ ...s, loading: true, error: null }));
      const params = new URLSearchParams({ hanja, sound, page: String(page), exclude: excludeId });
      try {
        const res = await fetch(`/api/related?${params}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Couldn't load related words.");
        setState((s) => ({
          entries: page === 1 ? body.entries : [...s.entries, ...body.entries],
          page,
          hasMore: body.hasMore,
          loading: false,
          error: null,
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Couldn't load related words.";
        setState((s) => ({ ...s, loading: false, error: message }));
      }
    },
    [hanja, sound, excludeId],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  return (
    <section className="mt-4 rounded-lg border border-stone-200 bg-stone-100/60 p-4 dark:border-stone-800 dark:bg-stone-900/60">
      <h3 className="mb-2 font-medium">
        Words with <span className="font-hanja text-xl">{hanja}</span>
      </h3>
      {state.entries.length > 0 && (
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {state.entries.map((e) => (
            <li key={e.id}>
              <Link href={`/?q=${encodeURIComponent(e.word)}`} className="flex flex-wrap items-baseline gap-x-3 py-1.5 hover:underline">
                <span className="text-lg">{e.word}</span>
                <span className="font-hanja text-stone-600 dark:text-stone-400">{e.origin}</span>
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
          <button type="button" className="underline" onClick={() => void load(state.page + 1 || 1)}>
            Retry
          </button>
        </p>
      )}
      {state.loading && <p className="mt-2 text-sm text-stone-500">Loading…</p>}
      {!state.loading && !state.error && state.hasMore && (
        <button
          type="button"
          onClick={() => void load(state.page + 1)}
          className="mt-3 rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-white dark:border-stone-700 dark:hover:bg-stone-800"
        >
          View more
        </button>
      )}
    </section>
  );
}
