"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);

  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
      }}
    >
      <input
        name="q"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Korean word, e.g. 발전"
        autoComplete="off"
        lang="ko"
        className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2 text-lg outline-none focus:border-stone-500 dark:border-stone-700 dark:bg-stone-900"
      />
      <button
        type="submit"
        className="rounded-lg bg-stone-800 px-5 py-2 font-medium text-white hover:bg-stone-700 dark:bg-stone-200 dark:text-stone-900 dark:hover:bg-stone-300"
      >
        Search
      </button>
    </form>
  );
}
