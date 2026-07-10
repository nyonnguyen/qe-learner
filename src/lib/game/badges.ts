import type { BadgeDefinition, Planet } from "@/schemas/content";

// ---------------------------------------------------------------------------
// Badge engine — pure, idempotent evaluation per docs/DESIGN.md §6.3.
// ---------------------------------------------------------------------------

export interface BadgeEvalParams {
  planets: Planet[];
  /** moduleId -> current status string (e.g. "COMPLETED"). Accepts plain
   * strings (not the `ProgressStatus` union) so callers can pass whatever
   * they already have (Prisma enum values included) without extra casts. */
  moduleStatus: Map<string, string>;
  existingBadgeIds: Iterable<string>;
}

/**
 * Two badge sources exist in content today (there is no separate
 * `Level.badgeId` field in `src/schemas/content.ts`):
 *  - `Module.badgeId` — awarded when that module's status is `COMPLETED`.
 *    Content convention (assumption, flagged for `qe-content`/QA): authors
 *    attach this to the LAST module of a level to represent the "level
 *    completion +1000 + badge" reward from §6.1.
 *  - `Planet.badge` — awarded when every module across every level of the
 *    planet is `COMPLETED` (planet-completion badge).
 *
 * Idempotent: already-earned ids (`existingBadgeIds`, i.e. persisted
 * `UserBadge` rows) are never returned again, and a badge referenced by
 * multiple content nodes is only ever emitted once per call.
 */
export function evaluateBadges(params: BadgeEvalParams): string[] {
  const existing = new Set(params.existingBadgeIds);
  const newlyEarned: string[] = [];

  const award = (badgeId: string) => {
    if (existing.has(badgeId)) return;
    existing.add(badgeId);
    newlyEarned.push(badgeId);
  };

  for (const planet of params.planets) {
    const allModules = planet.levels.flatMap((level) => level.modules);

    for (const mod of allModules) {
      if (mod.badgeId && params.moduleStatus.get(mod.id) === "COMPLETED") {
        award(mod.badgeId);
      }
    }

    if (planet.badge) {
      // A coming-soon planet has `allModules.length === 0`; guard so it can
      // never vacuously satisfy `.every(...)` and hand out its badge for free.
      const planetComplete =
        allModules.length > 0 && allModules.every((m) => params.moduleStatus.get(m.id) === "COMPLETED");
      if (planetComplete) {
        award(planet.badge);
      }
    }
  }

  return newlyEarned;
}

/** Generic fallback icon for a badge id that has no authored `BadgeDefinition`
 * yet (§15.2 DESIGN.md) — content is authored gradually across phases, so a
 * missing definition is expected, not an error. */
export const FALLBACK_BADGE_ICON = "🏅";

/**
 * Resolve a badge id to its display metadata. Pure lookup by `id` — falls
 * back to `{ name: badgeId, icon: FALLBACK_BADGE_ICON }` instead of throwing
 * when `definitions` doesn't (yet) contain that id, per §15.2: "Badge id
 * không có definition → fallback hiển thị (tên = id, icon mặc định 🏅) —
 * không throw".
 */
export function resolveBadgeDefinition(badgeId: string, definitions: BadgeDefinition[]): BadgeDefinition {
  const found = definitions.find((d) => d.id === badgeId);
  if (found) return found;
  return { id: badgeId, name: badgeId, icon: FALLBACK_BADGE_ICON, description: "" };
}

export interface BadgeCollectionItem extends BadgeDefinition {
  earned: boolean;
}

/**
 * Build the full badge "collection" display list for `/profile` (§15.4
 * DESIGN.md): every authored `BadgeDefinition` PLUS any earned badge id that
 * doesn't (yet) have one — resolved via `resolveBadgeDefinition`'s fallback —
 * so an earned badge can never silently disappear from a user's collection
 * just because content hasn't caught up with a display name for it yet.
 * Earned badges sort first (keeps the "you already have these" payoff
 * visible without scrolling); otherwise stable order follows `definitions`.
 */
export function buildBadgeCollection(
  definitions: BadgeDefinition[],
  earnedBadgeIds: Iterable<string>
): BadgeCollectionItem[] {
  const earned = new Set(earnedBadgeIds);
  const allIds = Array.from(new Set([...definitions.map((d) => d.id), ...earned]));
  return allIds
    .map((id) => ({ ...resolveBadgeDefinition(id, definitions), earned: earned.has(id) }))
    .sort((a, b) => Number(b.earned) - Number(a.earned));
}
