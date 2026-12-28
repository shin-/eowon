import Link from "next/link";

export function SiteHeader({ playLink = false }: { playLink?: boolean }) {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight leading-0">
          <Link href="/">어원</Link> <span className="font-hanja text-stone-500">語源</span>
        </h1>
        {playLink && (
          <Link
            href="/play"
            className="-my-4 shrink-0 rounded-lg border border-stone-800 px-4 py-1.5 text-sm font-medium hover:bg-stone-200 dark:border-stone-200 dark:hover:bg-stone-800"
          >
            Daily Play
          </Link>
        )}
      </div>
      <h2 className="italic text-sm">Look up a word, discover the hanja</h2>
    </>
  );
}
