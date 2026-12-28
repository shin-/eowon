import Link from "next/link";

export function SiteHeader({ playLink = false }: { playLink?: boolean }) {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight leading-0">
          <Link href="/">어원</Link> <span className="font-hanja text-stone-500">語源</span>
        </h1>
        {playLink && (
          <Link href="/play" className="text-sm underline hover:no-underline">
            Play today&apos;s words
          </Link>
        )}
      </div>
      <h2 className="italic text-sm">Look up a word, discover the hanja</h2>
    </>
  );
}
