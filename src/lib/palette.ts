/**
 * Character colors: Tailwind 700 shades in light mode (600 is too faint for small text on white), 400 in dark mode. Listed literally so
 * Tailwind generates them. Kept dependency-free so client components can import it.
 * Colors are assigned across the whole results page, so the six most distinct come first; the last four only show up on pages with
 * more than six different Hanja.
 */
export const PALETTE = [
  "text-orange-700 dark:text-orange-400",
  "text-sky-700 dark:text-sky-400",
  "text-emerald-700 dark:text-emerald-400",
  "text-violet-700 dark:text-violet-400",
  "text-rose-700 dark:text-rose-400",
  "text-lime-700 dark:text-lime-400",
  "text-fuchsia-700 dark:text-fuchsia-400",
  "text-amber-700 dark:text-amber-400",
  "text-cyan-700 dark:text-cyan-400",
  "text-teal-700 dark:text-teal-400",
] as const;
