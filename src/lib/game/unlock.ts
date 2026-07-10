import type { Planet } from "@/schemas/content";

// ---------------------------------------------------------------------------
// Unlock engine — pure function per docs/DESIGN.md §6.2.
//
// Deliberately decoupled from `@prisma/client` (no runtime import) so it stays
// trivially unit-testable without a DB. `ProgressStatus` below mirrors the
// Prisma enum of the same name value-for-value; callers (API routes) map
// Prisma rows into `ModuleProgressInput`/`CheckpointResultInput` and map this
// function's output back into whatever shape they need.
// ---------------------------------------------------------------------------

export type ProgressStatus = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";

/** Module navigability as seen by the map/player UI — adds COMING_SOON (§6.5),
 * which is NOT a `ProgressStatus` value (never persisted to `ModuleProgress`;
 * a coming-soon planet has no rows to persist in the first place). */
export type ModuleNavStatus = ProgressStatus | "COMING_SOON";

export interface ModuleProgressInput {
  moduleId: string;
  status: ProgressStatus;
}

export interface CheckpointResultInput {
  checkpointId: string;
  passed: boolean;
}

/**
 * A planet as seen by the unlock engine — the same shape as the content Zod
 * `Planet` type, plus an optional explicit `comingSoon` flag. Per §6.5 the
 * *implicit* coming-soon signal is "planet has zero levels" (no content
 * authored under `src/content/planets/<slug>` yet); `comingSoon: true` is an
 * escape hatch for content that wants to force the same state even though it
 * happens to carry placeholder levels/modules (e.g. a preview under review).
 */
export type UnlockPlanet = Planet & { comingSoon?: boolean };

/**
 * Compute the navigable status of every module across every planet, given the
 * user's persisted `ModuleProgress` rows and `CheckpointResult` rows.
 *
 * Rules (docs/DESIGN.md §6.2):
 * - A planet with no levels/modules (or explicitly `comingSoon: true`) marks
 *   ALL of its modules `COMING_SOON` — distinct from `LOCKED`.
 * - The first module of the first level of a (non-coming-soon) planet is
 *   `AVAILABLE` by default (unless already `IN_PROGRESS`/`COMPLETED`, or
 *   gated by its own checkpoint).
 * - A module becomes eligible for `AVAILABLE` once the previous module in its
 *   level is `COMPLETED`. The first module of a level (after the first)
 *   becomes eligible once the previous level is fully `COMPLETED`.
 * - A module with a `checkpointId` stays gated (`LOCKED`) until
 *   `CheckpointResult.passed === true` for that checkpoint exists — even if
 *   the prior-module/prior-level condition above is otherwise satisfied
 *   ("Foundation Alert" gate).
 * - `User.track` is NEVER read by this function (confirmed 2026-07-04 — track
 *   is display-order only, never a lock mechanism). There isn't even a
 *   parameter for it.
 *
 * Assumptions (flagged for QA/PM — not explicit in DESIGN.md):
 * 1. A level with zero modules is treated as vacuously "completed" so it
 *    can't deadlock the level that follows it. This only matters for
 *    malformed/edge-case content (real modules require `modules.min(1)` via
 *    `LevelSchema`); see the dedicated boundary test.
 * 2. Gating is only ever WITHIN a planet (module-in-level, level-in-planet).
 *    There is no "finish planet N before planet N+1's first module opens"
 *    gate — a non-coming-soon planet's first module is AVAILABLE by default
 *    regardless of any other planet's completion (matches the literal Phase
 *    1 task spec). Under real Phase 1 content this is moot: planets 2-6 have
 *    no content yet and are always COMING_SOON regardless of progress. This
 *    should be revisited before Hành tinh 2 content ships with real levels,
 *    since two simultaneously-AVAILABLE planets may not match the intended
 *    narrative pacing.
 */
export function computeUnlockState(
  planets: UnlockPlanet[],
  moduleProgress: ModuleProgressInput[],
  checkpointResults: CheckpointResultInput[] = []
): Map<string, ModuleNavStatus> {
  const progressByModuleId = new Map(moduleProgress.map((p) => [p.moduleId, p.status]));
  const checkpointPassed = new Map(checkpointResults.map((c) => [c.checkpointId, c.passed]));
  const result = new Map<string, ModuleNavStatus>();

  const sortedPlanets = [...planets].sort((a, b) => a.order - b.order);

  for (const planet of sortedPlanets) {
    const isComingSoon = planet.comingSoon === true || planet.levels.length === 0;
    const sortedLevels = [...planet.levels].sort((a, b) => a.order - b.order);

    // First level of a planet is open by default.
    let previousLevelCompleted = true;

    for (const level of sortedLevels) {
      const sortedModules = [...level.modules].sort((a, b) => a.order - b.order);
      let previousModuleCompleted = previousLevelCompleted;

      for (const mod of sortedModules) {
        const existingStatus = progressByModuleId.get(mod.id);

        let status: ModuleNavStatus;
        if (isComingSoon) {
          status = "COMING_SOON";
        } else if (existingStatus === "COMPLETED") {
          status = "COMPLETED";
        } else if (existingStatus === "IN_PROGRESS") {
          status = "IN_PROGRESS";
        } else if (!previousModuleCompleted) {
          status = "LOCKED";
        } else if (mod.checkpointId && checkpointPassed.get(mod.checkpointId) !== true) {
          // Foundation Alert gate: everything else says "unlockable", but the
          // checkpoint tied to this module hasn't been passed yet.
          status = "LOCKED";
        } else {
          status = "AVAILABLE";
        }

        result.set(mod.id, status);
        previousModuleCompleted = status === "COMPLETED";
      }

      // Vacuous truth for a zero-module level — see assumption above.
      previousLevelCompleted =
        sortedModules.length === 0 ? true : sortedModules.every((m) => result.get(m.id) === "COMPLETED");
    }
  }

  return result;
}
