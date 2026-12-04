"use client";

import { useEffect } from "react";
import { addToHistory } from "@/lib/history";

/** Records a successful search in local history. Renders nothing. */
export function RecordSearch({ q }: { q: string }) {
  useEffect(() => {
    addToHistory(q);
  }, [q]);
  return null;
}
