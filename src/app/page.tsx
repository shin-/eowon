import { Suspense } from "react";
import { getDictionary } from "@/lib/dictionary";
import { normalizeQuery } from "@/lib/query";
import { getWordResults } from "@/lib/service";
import { RecentSearches } from "./components/RecentSearches";
import { RecordSearch } from "./components/RecordSearch";
import { SearchBox } from "./components/SearchBox";
import { WordCards } from "./components/WordCards";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight leading-0">
        어원 <span className="font-hanja text-stone-500">語源</span>
      </h1>
      <h2 className="italic text-sm">Look up a word, discover the hanja</h2>
      <Suspense fallback={<SearchBox initial="" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const q = normalizeQuery((await searchParams).q);
  return (
    <>
      <SearchBox key={`search:${q}`} initial={q} />
      <RecentSearches />
      {q && (
        <Suspense key={`lookup:${q}`} fallback={<p className="text-stone-500">Looking up {q}…</p>}>
          <Lookup q={q} />
        </Suspense>
      )}
    </>
  );
}

async function Lookup({ q }: { q: string }) {
  let dictionary;
  try {
    dictionary = getDictionary();
  } catch (err) {
    console.error(err);
    return <p className="rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-950/40 dark:text-red-300">Dictionary API key is not configured.</p>;
  }
  const result = await getWordResults(dictionary, q);
  if (result.status === "error") {
    return <p className="rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-950/40 dark:text-red-300">{result.message}</p>;
  }
  if (result.status === "not-found") {
    return <p className="text-stone-600">No dictionary entry found for “{q}”.</p>;
  }
  return (
    <>
      <RecordSearch q={q} />
      <WordCards key={q} cards={result.cards} />
    </>
  );
}
