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
}

async function fetchProgressState(): Promise<ProgressStateResponse> {
  const response = await fetch("/api/progress/state");
  if (!response.ok) {
    throw new Error(`Failed to load progress state (HTTP ${response.status})`);
  }
  return response.json();
}

export function useProgressState() {
  return useQuery({
    queryKey: ["progress-state"],
    queryFn: fetchProgressState,
  });
}
