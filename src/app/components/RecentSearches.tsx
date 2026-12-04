"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearHistory, getHistory, HISTORY_EVENT } from "@/lib/history";

export function RecentSearches() {
  // Read after mount: localStorage doesn't exist during server rendering.
  const [items, setItems] = useState<string[] | null>(null);

  useEffect(() => {
    const refresh = () => setItems(getHistory());
    refresh();
    window.addEventListener(HISTORY_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(HISTORY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Recent searches" className="-mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      <span className="text-stone-500">Recent:</span>
      {items.map((q, i) => (
        <span key={q} className="flex items-baseline gap-x-2">
          {i > 0 && <span className="text-stone-400">·</span>}
          <Link href={`/?q=${encodeURIComponent(q)}`} className="hover:underline">
            {q}
          </Link>
        </span>
      ))}
      <button type="button" onClick={clearHistory} className="ml-2 text-stone-500 underline hover:text-stone-800 dark:hover:text-stone-200">
        clear
      </button>
    </nav>
  );
}
