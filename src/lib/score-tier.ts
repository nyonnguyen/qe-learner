import { CheckCircle2, type LucideIcon } from "lucide-react";

// ---------------------------------------------------------------------------
// Score-tier thresholds shared by `SummaryScreen` (module-player-client.tsx),
// the Checkpoint result view (checkpoint-client.tsx), and (batch B) the
// Planet Map node badge — docs/DESIGN.md §52.1. Pure/no React here so it's
// trivially unit-testable and reusable from a server component later.
// ---------------------------------------------------------------------------

export type ScoreTier = "perfect" | "great" | "pass" | "needs-work";

export interface ScoreTierInfo {
  tier: ScoreTier;
  /** Tailwind classes for a pill badge — same `bg-{color}-500 / 15` +
   * `text-{color}-600 dark:text-{color}-400` pattern already used by
   * `FeedbackPanel` in module-player-client.tsx. */
  badgeClassName: string;
  /** Only the "perfect" tier gets an icon (docs/DESIGN.md §52.1) — the other
   * 3 tiers are color-only, same as `FeedbackPanel`'s failing state today. */
  icon?: LucideIcon;
}

export function getScoreTier(percent: number): ScoreTierInfo {
  if (percent >= 100) {
    return {
      tier: "perfect",
      badgeClassName: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      icon: CheckCircle2,
    };
  }
  if (percent >= 80) {
    return { tier: "great", badgeClassName: "bg-sky-500/15 text-sky-600 dark:text-sky-400" };
  }
  if (percent >= 50) {
    return { tier: "pass", badgeClassName: "bg-amber-500/15 text-amber-600 dark:text-amber-400" };
  }
  return { tier: "needs-work", badgeClassName: "bg-rose-500/15 text-rose-600 dark:text-rose-400" };
}
