// ---------------------------------------------------------------------------
// Planet Map score badge (docs/DESIGN.md §52.4) — pure aggregation, kept free
// of Prisma on purpose (same convention as `unlock.ts`/`xp.ts`): the caller
// (`GET /api/progress/state`) does the actual query — `ActivityRun` stores
// ONE ROW PER ATTEMPT (`@@unique([userId, moduleId, activityId, attempt])`),
// so "current score" for an activity is the BEST score across its attempts,
// not the latest row. A single Prisma query can't do a nested
// group-by-module + avg-of-max-per-activity, so this is split in two:
// (1) caller runs `activityRun.groupBy({ by: ["moduleId", "activityId"],
//     _max: { score: true } })` — the best score per activity;
// (2) this function averages those best scores, grouped by `moduleId`.
// ---------------------------------------------------------------------------

export interface BestActivityScore {
  moduleId: string;
  /** `_max.score` for this (moduleId, activityId) group. */
  bestScore: number;
}

/** `moduleScore[moduleId] = avg(bestScore of every activity attempted in that
 * module)`. A module with zero attempted activities has no entry at all —
 * never a synthetic 0, since "no attempts yet" isn't the same as "scored
 * 0". */
export function averageBestScoresByModule(bestScores: BestActivityScore[]): Record<string, number> {
  const totals = new Map<string, { sum: number; count: number }>();
  for (const { moduleId, bestScore } of bestScores) {
    const entry = totals.get(moduleId) ?? { sum: 0, count: 0 };
    entry.sum += bestScore;
    entry.count += 1;
    totals.set(moduleId, entry);
  }

  return Object.fromEntries([...totals].map(([moduleId, { sum, count }]) => [moduleId, sum / count]));
}
