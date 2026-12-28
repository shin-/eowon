/** Required by the license wherever the words from krdict's export are shown. */
export function KrdictCredit() {
  return (
    <p className="mt-6 text-center text-xs text-stone-600 dark:text-stone-400">
      Words adapted from the{" "}
      <a href="https://krdict.korean.go.kr/eng" className="underline">
        Korean Learners&apos; Dictionary
      </a>{" "}
      (국립국어원),{" "}
      <a href="https://creativecommons.org/licenses/by-sa/2.0/kr/" className="underline">
        CC BY-SA 2.0 KR
      </a>
    </p>
  );
}
