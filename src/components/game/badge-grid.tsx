import type { BadgeCollectionItem } from "@/lib/game";
import { cn } from "@/lib/utils";

export interface BadgeGridProps {
  badges: BadgeCollectionItem[];
}

/**
 * Presentational badge collection grid for `/profile` (§15.4 DESIGN.md).
 * Takes an already-built `BadgeCollectionItem[]` (see
 * `buildBadgeCollection` in `src/lib/game/badges.ts`) — no data
 * fetching/lookup of its own, mirrors the `PlanetMap`/`computePlanetMapNodes`
 * split already used elsewhere in this codebase. Earned badges render in
 * full color; not-yet-earned ones render muted/grayscale (still visible —
 * "sưu tập" motivation, not hidden — per §15.4).
 */
export function BadgeGrid({ badges }: BadgeGridProps) {
  if (badges.length === 0) {
    return <p className="text-sm text-muted-foreground">Chưa có huy hiệu nào trong hệ thống.</p>;
  }

  return (
    <ul role="list" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {badges.map((badge) => (
        <li
          key={badge.id}
          data-testid="badge-card"
          data-earned={badge.earned}
          title={badge.description || undefined}
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl border p-4 text-center transition-colors",
            badge.earned
              ? "border-primary/40 bg-primary/5"
              : "border-border bg-muted/30 opacity-50 grayscale"
          )}
        >
          <span className="text-3xl" aria-hidden>
            {badge.icon}
          </span>
          <span className="text-sm font-medium">{badge.name}</span>
          <span className={cn("text-xs", badge.earned ? "text-primary" : "text-muted-foreground")}>
            {badge.earned ? "Đã đạt" : "Chưa đạt"}
          </span>
        </li>
      ))}
    </ul>
  );
}
