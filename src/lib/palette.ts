/**
 * Character colors: Tailwind 700 shades in light mode (600 is too faint for small text on white), 400 in dark mode. Listed literally so
 * Tailwind generates them. Kept dependency-free so client components can import it.
 */
export const PALETTE = [
  "text-orange-700 dark:text-orange-400",
  "text-sky-700 dark:text-sky-400",
  "text-emerald-700 dark:text-emerald-400",
  "text-violet-700 dark:text-violet-400",
  "text-rose-700 dark:text-rose-400",
  "text-lime-700 dark:text-lime-400",
] as const;
