/** Day keys and day/week/month periods, all in the server's local time zone. */

export type View = "day" | "week" | "month";
export type Period = { view: View; anchor: string; days: string[]; label: string; prev: string; next: string | null };

const pad = (n: number) => String(n).padStart(2, "0");

/** Server-local date as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses YYYY-MM-DD as a local date; null if malformed or impossible (2026-02-30). */
function parseDay(s: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const date = new Date(y, mo, d);
  return date.getFullYear() === y && date.getMonth() === mo && date.getDate() === d ? date : null;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", o);

function weekLabel(start: Date, end: Date): string {
  if (start.getFullYear() !== end.getFullYear()) {
    return `${fmt(start, { month: "short", day: "numeric", year: "numeric" })} – ${fmt(end, { month: "short", day: "numeric", year: "numeric" })}`;
  }
  const endPart = start.getMonth() === end.getMonth() ? String(end.getDate()) : fmt(end, { month: "short", day: "numeric" });
  return `${fmt(start, { month: "short", day: "numeric" })} – ${endPart}, ${end.getFullYear()}`;
}

export function parsePeriod(view: string | undefined, date: string | undefined, now: Date): Period {
  const parsed = parseDay(date);
  const v: View = parsed && (view === "week" || view === "month") ? view : "day";
  const at = parsed ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let start: Date, end: Date, prev: Date, next: Date, label: string;
  if (v === "week") {
    start = addDays(at, -((at.getDay() + 6) % 7)); // back to Monday
    end = addDays(start, 6);
    prev = addDays(start, -7);
    next = addDays(start, 7);
    label = weekLabel(start, end);
  } else if (v === "month") {
    start = new Date(at.getFullYear(), at.getMonth(), 1);
    end = new Date(at.getFullYear(), at.getMonth() + 1, 0);
    prev = new Date(at.getFullYear(), at.getMonth() - 1, 1);
    next = new Date(at.getFullYear(), at.getMonth() + 1, 1);
    label = fmt(start, { month: "long", year: "numeric" });
  } else {
    start = end = at;
    prev = addDays(at, -1);
    next = addDays(at, 1);
    label = fmt(at, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  }

  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(dayKey(d));
  const nextKey = dayKey(next);
  return { view: v, anchor: dayKey(start), days, label, prev: dayKey(prev), next: nextKey > dayKey(now) ? null : nextKey };
}
