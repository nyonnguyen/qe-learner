// ---------------------------------------------------------------------------
// XP engine — pure decision logic per docs/DESIGN.md §6.1 (updated retry
// policy, 2026-07-04). Kept free of Prisma/DB access on purpose: the API
// route (`src/app/api/progress/activity-run`) reads real `ActivityRun` rows
// and calls these functions with plain data.
// ---------------------------------------------------------------------------

export interface ActivityRunLike {
  moduleId: string;
  activityId: string;
  passed: boolean;
}

/**
 * Did a passing `ActivityRun` already exist for (moduleId, activityId) BEFORE
 * the run currently being evaluated? Caller is responsible for scoping
 * `priorRuns` to the right user (kept out of this function so it stays a
 * trivial 3-argument pure check to unit test).
 */
export function hasPriorPassingRun(priorRuns: ActivityRunLike[], moduleId: string, activityId: string): boolean {
  return priorRuns.some((r) => r.moduleId === moduleId && r.activityId === activityId && r.passed);
}

export interface ActivityXpDecision {
  awardXp: boolean;
  xpAwarded: number;
}

/**
 * §6.1 retry policy: unlimited retries are allowed (every attempt still
 * persists a new `ActivityRun` with an incrementing `attempt`), but XP for an
 * activity is granted ONLY the first time a passing run exists for
 * (userId, moduleId, activityId). A failed retry never awards XP; a passing
 * retry AFTER an earlier pass never re-awards XP either.
 */
export function decideActivityXp(params: {
  activityXp: number;
  passed: boolean;
  priorRuns: ActivityRunLike[];
  moduleId: string;
  activityId: string;
}): ActivityXpDecision {
  if (!params.passed) {
    return { awardXp: false, xpAwarded: 0 };
  }
  const alreadyEarned = hasPriorPassingRun(params.priorRuns, params.moduleId, params.activityId);
  if (alreadyEarned) {
    return { awardXp: false, xpAwarded: 0 };
  }
  return { awardXp: true, xpAwarded: params.activityXp };
}

/** Flat completion bonuses (§6.1) — NOT read from content; content's
 * `Module.xp`/activity `xp` fields drive per-activity awards only. */
export const MODULE_COMPLETION_XP = 100;
export const LEVEL_COMPLETION_XP = 1000;

/**
 * A module is "complete" once every one of its activities has at least one
 * passing run recorded. `passingActivityIds` should include the just-graded
 * activity if it passed.
 */
export function isModuleComplete(activityIds: string[], passingActivityIds: Set<string>): boolean {
  return activityIds.length > 0 && activityIds.every((id) => passingActivityIds.has(id));
}

/**
 * A level is "complete" once every module in it has status COMPLETED.
 * A level with zero modules is vacuously complete (matches the assumption in
 * `unlock.ts` — documented there — so it can't deadlock the next level).
 */
export function isLevelComplete(moduleIds: string[], moduleStatus: Map<string, string>): boolean {
  return moduleIds.every((id) => moduleStatus.get(id) === "COMPLETED");
}

/**
 * Rollup XP bonuses for this update. Caller decides `moduleJustCompleted` /
 * `levelJustCompleted` by comparing "was already COMPLETED before this
 * update?" vs "is COMPLETED now?" — that's what makes the +100/+1000 award
 * idempotent (never re-granted once already completed).
 */
export function computeRollupXp(params: { moduleJustCompleted: boolean; levelJustCompleted: boolean }): number {
  let xp = 0;
  if (params.moduleJustCompleted) xp += MODULE_COMPLETION_XP;
  if (params.levelJustCompleted) xp += LEVEL_COMPLETION_XP;
  return xp;
}

export interface XpLevelProgress {
  /** Display-only "level" derived from total XP — NOT a data model concept
   * (§15.3 DESIGN.md, 2026-07-09): `floor(xp / LEVEL_COMPLETION_XP) + 1`. */
  level: number;
  /** XP accumulated within the current level (0..LEVEL_COMPLETION_XP - 1). */
  currentLevelXp: number;
  /** XP still needed to reach the next level threshold. */
  xpToNextLevel: number;
  /** `currentLevelXp / LEVEL_COMPLETION_XP`, in [0, 1) — feeds the XP bar. */
  progressRatio: number;
}

/**
 * Pure UI-derivation of "level" + progress-to-next-level from total XP.
 * Reuses the existing `LEVEL_COMPLETION_XP = 1000` milestone (§6.1) as the
 * per-level XP span — every 1000 XP is a new "level" for display purposes
 * only; this has no bearing on unlock/badge logic. Negative/non-integer input
 * is defensively clamped/floored rather than throwing (XP should never be
 * negative in practice, but this stays a total pure function).
 */
export function computeXpLevelProgress(xp: number): XpLevelProgress {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / LEVEL_COMPLETION_XP) + 1;
  const currentLevelXp = safeXp % LEVEL_COMPLETION_XP;
  const xpToNextLevel = LEVEL_COMPLETION_XP - currentLevelXp;
  const progressRatio = currentLevelXp / LEVEL_COMPLETION_XP;
  return { level, currentLevelXp, xpToNextLevel, progressRatio };
}
