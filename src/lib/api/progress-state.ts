"use client";

import { useQuery } from "@tanstack/react-query";

import type { ModuleNavStatus } from "@/lib/game";

// Thin client for the real `GET /api/progress/state` route handler (§ Progress
// API, docs/PLAN.md 2026-07-05 log). Shared by the map page and the planet
// page so both read the exact same live data — no mocked/hand-rolled state.
export interface ProgressStateResponse {
  xp: number;
  track: "A" | "B" | null;
  moduleStatus: Record<string, ModuleNavStatus>;
  badges: string[];
  checkpoints: Record<string, boolean>;
  /** Average of each activity's BEST score across attempts, grouped by
   * moduleId (docs/DESIGN.md §52.4) — feeds the Planet Map score badge.
   * Modules with no attempts yet have no entry (never a synthetic 0). */
  moduleScore: Record<string, number>;
}

async function fetchProgressState(): Promise<ProgressStateResponse> {
  const response = await fetch("/api/progress/state");
  if (!response.ok) {
    throw new Error(`Failed to load progress state (HTTP ${response.status})`);
  }
  return response.json();
}

/**
 * `initialData` (docs/DESIGN.md §55.3) — when the caller already has the
 * state computed server-side (`getProgressStateForUser`, same page's
 * `page.tsx`, in parallel with `getContentGraph()`), pass it through here so
 * TanStack Query seeds the cache with it instead of showing a loading state
 * and firing a redundant `fetch` on mount. `undefined` (the default) keeps
 * today's behavior exactly — a normal client-side fetch on mount.
 */
export function useProgressState(initialData?: ProgressStateResponse) {
  return useQuery({
    queryKey: ["progress-state"],
    queryFn: fetchProgressState,
    initialData,
  });
}
