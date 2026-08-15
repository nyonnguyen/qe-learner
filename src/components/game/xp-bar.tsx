import { Sparkles } from "lucide-react";

import { computeXpLevelProgress } from "@/lib/game";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface XpBarProps {
  xp: number;
  /** Compact rendering (single-line, used inside `GameNav`) vs. the fuller
   * layout used on `/profile` (§15.3/§15.4 DESIGN.md). */
  compact?: boolean;
  className?: string;
}

/**
 * Pure presentational XP bar — derives "level" + progress purely from `xp`
 * via `computeXpLevelProgress` (§15.3 DESIGN.md). No data fetching of its own
 * so it can be reused both from `GameNav` (client component, fetches
 * `xp` via `useProgressState`) and from the server-rendered `/profile` page
 * (passes `user.xp` straight from Prisma) without pulling TanStack Query into
 * a server component.
 */
export function XpBar({ xp, compact = false, className }: XpBarProps) {
  const { level, currentLevelXp, xpToNextLevel, progressRatio } = computeXpLevelProgress(xp);

  return (
    <div
      className={cn("flex items-center gap-2", compact ? "min-w-[9rem]" : "w-full flex-col items-stretch gap-1.5", className)}
      data-testid="xp-bar"
    >
      <div className={cn("flex items-center gap-2 text-sm", compact ? "" : "justify-between")}>
        <span className="flex items-center gap-1 font-medium text-ink">
          <Sparkles className="size-3.5 text-signal" aria-hidden />
          Cấp {level}
        </span>
        {/* Machine-facing number → mono + tabular, so it doesn't jitter as XP
            ticks up (docs/DESIGN.md §60). */}
        <span className="font-mono text-xs tabular-nums text-signal">{xp} XP</span>
      </div>
      <Progress
        value={Math.round(progressRatio * 100)}
        aria-label={`Tiến độ cấp ${level}: ${currentLevelXp}/1000 XP, còn ${xpToNextLevel} XP để lên cấp ${level + 1}`}
        className={compact ? "min-w-[8rem] flex-1" : "w-full"}
      />
      {!compact ? (
        <span className="font-mono text-xs tabular-nums text-ink-dim">
          {currentLevelXp}/1000 XP — còn {xpToNextLevel} XP để lên Cấp {level + 1}
        </span>
      ) : null}
    </div>
  );
}
