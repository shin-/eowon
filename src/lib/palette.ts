/**
 * Character colors: Tailwind 600 shades in light mode, 400 in dark mode. Listed literally so
 * Tailwind generates them. Kept dependency-free so client components can import it.
 */
export const PALETTE = [
  "text-orange-600 dark:text-orange-400",
  "text-sky-600 dark:text-sky-400",
  "text-emerald-600 dark:text-emerald-400",
  "text-violet-600 dark:text-violet-400",
  "text-rose-600 dark:text-rose-400",
  "text-lime-600 dark:text-lime-400",
] as const;
