import { getScoreTier } from "@/lib/score-tier";
import { cn } from "@/lib/utils";

export interface ScoreBadgeProps {
  /** 0-100. */
  percent: number;
  className?: string;
}

/** Colored score pill — docs/DESIGN.md §52.1. Rounds `percent` for display
 * (average-of-scores callers, e.g. `SummaryScreen`, can produce fractions). */
export function ScoreBadge({ percent, className }: ScoreBadgeProps) {
  const { badgeClassName, icon: Icon } = getScoreTier(percent);
  const rounded = Math.round(percent);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold",
        badgeClassName,
        className
      )}
    >
      {Icon ? <Icon className="size-4 shrink-0" aria-hidden /> : null}
      {rounded}/100
    </span>
  );
}
