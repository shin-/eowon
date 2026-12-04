const KEY = "eowon:history";
const MAX = 50;
export const HISTORY_EVENT = "eowon:history";

export function getHistory(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function save(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage full or unavailable (e.g. private mode): history is best-effort.
  }
  window.dispatchEvent(new Event(HISTORY_EVENT));
}

export function addToHistory(q: string): void {
  save([q, ...getHistory().filter((h) => h !== q)].slice(0, MAX));
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(HISTORY_EVENT));
}
