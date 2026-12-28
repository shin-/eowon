import type { Metadata } from "next";
import { KrdictCredit } from "../components/KrdictCredit";
import { PlayGame } from "../components/play/PlayGame";
import { SiteHeader } from "../components/SiteHeader";

export const metadata: Metadata = {
  title: "Daily game · Eowon",
  description: "Two words a day: write the Korean word from one of its Hanja",
};

export default function PlayPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <SiteHeader />
      <PlayGame />
      <KrdictCredit />
    </main>
  );
}
