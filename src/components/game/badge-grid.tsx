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
            // Earned badges are lit (signal border + a soft outward glow);
            // unearned ones are unpowered but still visible — the collection is
            // the motivation (§15.4).
            badge.earned
              ? "border-signal/40 bg-signal/5 shadow-[0_0_24px_-12px_rgba(34,211,238,0.9)]"
              : "border-hairline bg-board-raised/40 opacity-50 grayscale"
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
