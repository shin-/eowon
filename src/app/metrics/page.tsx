import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { checkMetricsAuth } from "@/lib/metrics/auth";
import { parsePeriod, type View } from "@/lib/metrics/dates";
import { CACHE_KINDS, ERROR_KINDS } from "@/lib/metrics/events";
import { getTelemetry } from "@/lib/metrics/recorder";
import type { Ranked, Report } from "@/lib/metrics/report";
import { ATTEMPTS } from "@/lib/play/types";

export const metadata: Metadata = { title: "Metrics · Eowon", robots: { index: false, follow: false } };

const VIEWS: View[] = ["day", "week", "month"];
const box = "rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-950";
const banner = "rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-950/40 dark:text-red-300";

export default function MetricsPage({ searchParams }: PageProps<"/metrics">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-stone-500">Loading metrics…</p>}>
        <Metrics searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Metrics({ searchParams }: { searchParams: PageProps<"/metrics">["searchParams"] }) {
  // The proxy already gates this page; checking again here keeps it closed if the proxy is ever misconfigured.
  const auth = await checkMetricsAuth((await headers()).get("authorization"), process.env.METRICS_PASSWORD);
  if (auth !== "ok") notFound();

  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const period = parsePeriod(one(params.view), one(params.date), new Date());
  const href = (view: View, date: string) => `/metrics?view=${view}&date=${date}`;

  const telemetry = getTelemetry();
  let report: Report | null = null;
  let failed = false;
  if (telemetry) {
    try {
      report = await telemetry.report(period.days);
    } catch (err) {
      console.error("metrics read failed", err);
      failed = true;
    }
  }

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Metrics</h1>
        <nav className="flex overflow-hidden rounded-lg border border-stone-300 text-sm dark:border-stone-700">
          {VIEWS.map((v) => (
            <Link
              key={v}
              href={href(v, period.anchor)}
              aria-current={v === period.view ? "page" : undefined}
              className={`px-3 py-1 capitalize ${v === period.view ? "bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900" : "hover:bg-stone-100 dark:hover:bg-stone-800"}`}
            >
              {v}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={href(period.view, period.prev)} className="px-2 text-xl hover:text-stone-500" aria-label="Previous period">
            ‹
          </Link>
          <span className="min-w-48 text-center font-medium">{period.label}</span>
          {period.next ? (
            <Link href={href(period.view, period.next)} className="px-2 text-xl hover:text-stone-500" aria-label="Next period">
              ›
            </Link>
          ) : (
            <span className="px-2 text-xl text-stone-300 dark:text-stone-700" aria-hidden>
              ›
            </span>
          )}
        </div>
      </header>

      {!telemetry && <p className="text-stone-600 dark:text-stone-400">Telemetry is disabled (REDIS_URL not set).</p>}
      {failed && <p className={banner}>Couldn&apos;t read metrics from Redis.</p>}
      {report && <ReportView report={report} />}
    </>
  );
}

const pct = (hit: number, miss: number) => (hit + miss === 0 ? "—" : `${Math.round((hit / (hit + miss)) * 100)}%`);

function ReportView({ report }: { report: Report }) {
  const hits = report.cache.word.hit + report.cache.related.hit;
  const misses = report.cache.word.miss + report.cache.related.miss;
  return (
    <>
      <p className="text-stone-700 dark:text-stone-300">
        Searches <b>{report.searches}</b> · Not found <b>{report.notFound}</b> · Errors <b>{report.errorTotal}</b> · Cache
        hit rate <b>{pct(hits, misses)}</b> ({hits}/{hits + misses})
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <GameStats game={report.game} />
        <RankTable title="Top searches" rows={report.topSearches} />
        <RankTable title="Not found" rows={report.topNotFound} />
        <section className={box}>
          <h2 className="mb-2 font-semibold">Errors</h2>
          <table className="w-full text-sm">
            <tbody>
              {ERROR_KINDS.map((k) => (
                <tr key={k} className="border-t border-stone-100 dark:border-stone-900">
                  <td className="py-1">{k}</td>
                  <td className="py-1 text-right tabular-nums">{report.errors[k]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className={box}>
          <h2 className="mb-2 font-semibold">Cache</h2>
          <table className="w-full text-sm">
            <thead className="text-stone-500">
              <tr>
                <th className="py-1 text-left font-normal" />
                <th className="py-1 text-right font-normal">Hits</th>
                <th className="py-1 text-right font-normal">Misses</th>
                <th className="py-1 text-right font-normal">Rate</th>
              </tr>
            </thead>
            <tbody>
              {[...CACHE_KINDS.map((k) => [k, report.cache[k]] as const), ["total", { hit: hits, miss: misses }] as const].map(
                ([k, c]) => (
                  <tr key={k} className="border-t border-stone-100 dark:border-stone-900">
                    <td className="py-1">{k}</td>
                    <td className="py-1 text-right tabular-nums">{c.hit}</td>
                    <td className="py-1 text-right tabular-nums">{c.miss}</td>
                    <td className="py-1 text-right tabular-nums">{pct(c.hit, c.miss)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

function GameStats({ game }: { game: Report["game"] }) {
  const th = "py-1 pl-2 text-right align-bottom font-normal";
  const td = "py-1 pl-2 text-right tabular-nums";
  return (
    <section className={`${box} min-w-0 md:col-span-2`}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-semibold">Daily game</h2>
        <p className="text-sm text-stone-500">by the player&apos;s date</p>
      </div>
      <p className="mb-2 text-sm text-stone-700 dark:text-stone-300">
        Plays <b>{game.plays}</b> · Perfect games <b>{game.perfect}</b>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-stone-500">
            <tr>
              <td />
              <th colSpan={ATTEMPTS} scope="colgroup" className={th}>
                Solved on attempt
              </th>
              <td colSpan={3} />
            </tr>
            <tr>
              <td />
              {Array.from({ length: ATTEMPTS }, (_, i) => (
                <th key={i} scope="col" className={th}>
                  {i + 1}
                </th>
              ))}
              <th scope="col" className={th}>Lost</th>
              <th scope="col" className={th}>Solved</th>
              <th scope="col" className={th}>Avg guesses</th>
            </tr>
          </thead>
          <tbody>
            {game.rounds.map((r, i) => (
              <tr key={i} className="border-t border-stone-100 dark:border-stone-900">
                <th scope="row" className="py-1 text-left font-normal whitespace-nowrap">Round {i + 1}</th>
                {r.solvedOn.map((n, a) => (
                  <td key={a} className={td}>{n}</td>
                ))}
                <td className={td}>{r.lost}</td>
                <td className={td}>{r.successRate === null ? "—" : `${Math.round(r.successRate * 100)}%`}</td>
                <td className={td}>{r.averageGuesses === null ? "—" : r.averageGuesses.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RankTable({ title, rows }: { title: string; rows: Ranked }) {
  return (
    <section className={box}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-stone-500">No data</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.word} className="border-t border-stone-100 dark:border-stone-900">
                <td className="w-8 py-1 text-stone-500 tabular-nums">{i + 1}</td>
                <td className="py-1">
                  {/* src=metrics: opening a word from here doesn't count as a search. */}
                  <Link href={`/?q=${encodeURIComponent(r.word)}&src=metrics`} className="hover:underline" prefetch={false}>
                    {r.word}
                  </Link>
                </td>
                <td className="py-1 text-right tabular-nums">{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
