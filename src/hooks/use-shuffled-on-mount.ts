"use client";

import { useEffect, useState } from "react";

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * True per-attempt randomization without breaking SSR/CSR hydration
 * (docs/DESIGN.md §52.2). `Math.random()` during render would make the
 * server's HTML and the client's first hydration pass disagree on order —
 * so this returns `items` in ORIGINAL order on the first render (matches
 * SSR exactly), then shuffles via Fisher-Yates inside a `useEffect` (runs
 * client-only, after mount/hydration) and re-renders once with the new
 * order. Re-shuffles once per mount, not on every `items` identity change —
 * callers that want a fresh order need a fresh mount (e.g. the module
 * player already remounts each activity via a `key` on retry/advance).
 */
export function useShuffledOnMount<T>(items: readonly T[]): T[] {
  const [order, setOrder] = useState<T[]>(() => [...items]);

  useEffect(() => {
    setOrder(shuffle(items));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return order;
}
