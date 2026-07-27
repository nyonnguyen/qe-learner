import { prisma } from "@/lib/db";
import { getBadgeDefinitions, getContentGraph, getDlcGraph } from "@/lib/content";
import { isOnline } from "@/lib/presence";

// Per-learner detail for `/admin/learners/[userId]` (docs/DESIGN.md §59.6).
// Server-only.
//
// The point of this view is deciding WHAT to recommend, so it deliberately
// surfaces the negative signals too: modules stuck IN_PROGRESS and FAILED
// checkpoints — those are the actionable ones, not the completed list.

export interface LearnerModuleRow {
  id: string;
  title: string;
  status: "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED" | "NOT_STARTED";
  bestScore: number | null;
  href: string;
}

export interface LearnerLevelRow {
  id: string;
  title: string;
  modules: LearnerModuleRow[];
}

export interface LearnerPlanetRow {
  id: string;
  title: string;
  slug: string;
  isDlc: boolean;
  completed: number;
  total: number;
  levels: LearnerLevelRow[];
}

export interface LearnerDetail {
  id: string;
  name: string | null;
  email: string | null;
  track: "A" | "B" | null;
  xp: number;
  online: boolean;
  lastSeenAt: string | null;
  currentModuleId: string | null;
  createdAt: string;
  badges: { id: string; title: string; earnedAt: string }[];
  checkpoints: { checkpointId: string; passed: boolean; score: number; createdAt: string }[];
  planets: LearnerPlanetRow[];
  totals: { completed: number; inProgress: number; totalModules: number; percent: number };
  recentActivity: {
    moduleId: string;
    activityId: string;
    score: number;
    passed: boolean;
    attempt: number;
    createdAt: string;
  }[];
}

export async function getLearnerDetail(userId: string, now: Date = new Date()): Promise<LearnerDetail | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      track: true,
      xp: true,
      lastSeenAt: true,
      lastSeenModuleId: true,
      createdAt: true,
    },
  });
  if (!user) return null;

  const [progress, badges, checkpoints, bestScores, recentRuns] = await Promise.all([
    prisma.moduleProgress.findMany({ where: { userId }, select: { moduleId: true, status: true } }),
    prisma.userBadge.findMany({ where: { userId }, orderBy: { earnedAt: "asc" } }),
    prisma.checkpointResult.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    prisma.activityRun.groupBy({ by: ["moduleId"], where: { userId }, _max: { score: true } }),
    prisma.activityRun.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { moduleId: true, activityId: true, score: true, passed: true, attempt: true, createdAt: true },
    }),
  ]);

  const statusByModule = new Map(progress.map((p) => [p.moduleId, p.status]));
  const bestByModule = new Map(bestScores.map((g) => [g.moduleId, g._max.score ?? null]));
  const badgeTitles = new Map(getBadgeDefinitions().map((b) => [b.id, b.name]));

  const planets: LearnerPlanetRow[] = [];
  let completed = 0;
  let inProgress = 0;
  let totalModules = 0;

  for (const [graph, isDlc] of [
    [getContentGraph(), false],
    [getDlcGraph(), true],
  ] as const) {
    for (const planet of graph) {
      let planetCompleted = 0;
      let planetTotal = 0;
      const levels: LearnerLevelRow[] = planet.levels.map((level) => ({
        id: level.id,
        title: level.title,
        modules: level.modules.map((mod) => {
          const status = (statusByModule.get(mod.id) ?? "NOT_STARTED") as LearnerModuleRow["status"];
          planetTotal += 1;
          totalModules += 1;
          if (status === "COMPLETED") {
            planetCompleted += 1;
            completed += 1;
          }
          if (status === "IN_PROGRESS") inProgress += 1;
          return {
            id: mod.id,
            title: mod.title,
            status,
            bestScore: bestByModule.get(mod.id) ?? null,
            // Deep link an admin can paste straight into a recommendation.
            href: isDlc ? `/dlc/module/${mod.id}` : `/module/${mod.id}`,
          };
        }),
      }));

      planets.push({
        id: planet.id,
        title: planet.title,
        slug: planet.slug,
        isDlc,
        completed: planetCompleted,
        total: planetTotal,
        levels,
      });
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    track: user.track,
    xp: user.xp,
    online: isOnline(user.lastSeenAt, now),
    lastSeenAt: user.lastSeenAt ? user.lastSeenAt.toISOString() : null,
    currentModuleId: user.lastSeenModuleId,
    createdAt: user.createdAt.toISOString(),
    badges: badges.map((b) => ({
      id: b.badgeId,
      title: badgeTitles.get(b.badgeId) ?? b.badgeId,
      earnedAt: b.earnedAt.toISOString(),
    })),
    checkpoints: checkpoints.map((c) => ({
      checkpointId: c.checkpointId,
      passed: c.passed,
      score: c.score,
      createdAt: c.createdAt.toISOString(),
    })),
    planets,
    totals: {
      completed,
      inProgress,
      totalModules,
      percent: totalModules === 0 ? 0 : Math.round((completed / totalModules) * 100),
    },
    recentActivity: recentRuns.map((r) => ({
      moduleId: r.moduleId,
      activityId: r.activityId,
      score: r.score,
      passed: r.passed,
      attempt: r.attempt,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
