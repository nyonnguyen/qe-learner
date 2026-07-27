import { prisma } from "@/lib/db";
import { getContentGraph } from "@/lib/content";
import { averageBestScoresByModule, computeUnlockState, type ProgressStatus } from "@/lib/game";
import type { ProgressStateResponse } from "./progress-state";

// Server-only (`node:fs` via `getContentGraph()`, `prisma` — never import
// from a "use client" file). Extracted (docs/DESIGN.md §55.3) from
// `GET /api/progress/state` (`src/app/api/progress/state/route.ts`) so the
// exact same computation can also run server-side, inside `map`/`planet`
// `page.tsx`, in parallel with `getContentGraph()` (instead of the client
// waterfall: render page -> hydrate -> THEN fetch `/api/progress/state`).
// Pure refactor — no behavior change; the route handler below still returns
// the identical JSON shape it always did, it just delegates the computation
// here now.
export async function getProgressStateForUser(userId: string): Promise<ProgressStateResponse> {
  const planets = getContentGraph();

  const [user, progress, badges, checkpoints, bestActivityScores] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.moduleProgress.findMany({ where: { userId } }),
    prisma.userBadge.findMany({ where: { userId } }),
    prisma.checkpointResult.findMany({ where: { userId } }),
    // Best (MAX) score per (moduleId, activityId) across every attempt —
    // `ActivityRun` has one row PER ATTEMPT (docs/DESIGN.md §52.4), not one
    // per activity. `averageBestScoresByModule` does the second step
    // (avg-of-max, grouped by moduleId) — a single Prisma query can't nest
    // group-by-module on top of a group-by-activity max.
    prisma.activityRun.groupBy({ by: ["moduleId", "activityId"], where: { userId }, _max: { score: true } }),
  ]);

  const moduleStatus = computeUnlockState(
    planets,
    progress.map((p) => ({ moduleId: p.moduleId, status: p.status as ProgressStatus })),
    checkpoints.map((c) => ({ checkpointId: c.checkpointId, passed: c.passed }))
  );

  const moduleScore = averageBestScoresByModule(
    bestActivityScores.map((g) => ({
      moduleId: g.moduleId,
      // Every returned group has at least 1 underlying row (that's what
      // makes it a group), and `score` is a non-nullable `Int` column, so
      // `_max.score` is never actually null here despite Prisma's
      // (necessarily conservative) `number | null` aggregate type.
      bestScore: g._max.score as number,
    }))
  );

  return {
    xp: user.xp,
    track: user.track,
    moduleStatus: Object.fromEntries(moduleStatus),
    badges: badges.map((b) => b.badgeId),
    checkpoints: Object.fromEntries(checkpoints.map((c) => [c.checkpointId, c.passed])),
    moduleScore,
  };
}
