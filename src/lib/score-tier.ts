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
  /** Tailwind classes for a pill badge, in board-palette semantic colours
   * (docs/DESIGN.md §60): `ok` = healthy/perfect, `signal` = good, `power` =
   * scraped a pass, `fault` = needs work. Same tokens `FeedbackPanel`
   * (module-player-client.tsx) uses, so a score reads identically wherever it
   * appears. */
  badgeClassName: string;
  /** Only the "perfect" tier gets an icon (docs/DESIGN.md §52.1) — the other
   * 3 tiers are color-only, same as `FeedbackPanel`'s failing state today. */
  icon?: LucideIcon;
}

export function getScoreTier(percent: number): ScoreTierInfo {
  if (percent >= 100) {
    return {
      tier: "perfect",
      badgeClassName: "bg-ok/15 text-ok ring-1 ring-ok/30",
      icon: CheckCircle2,
    };
  }
  if (percent >= 80) {
    return { tier: "great", badgeClassName: "bg-signal/15 text-signal ring-1 ring-signal/30" };
  }
  if (percent >= 50) {
    return { tier: "pass", badgeClassName: "bg-power/15 text-power ring-1 ring-power/30" };
  }
  return { tier: "needs-work", badgeClassName: "bg-fault/15 text-fault ring-1 ring-fault/30" };
}
