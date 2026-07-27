import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findModuleById, getBadgeDefinitions, getContentGraph } from "@/lib/content";
import { notifySystemEvent } from "@/lib/notifications";
import {
  computeRollupXp,
  computeUnlockState,
  decideActivityXp,
  evaluateBadges,
  isLevelComplete,
  isModuleComplete,
  type ModuleNavStatus,
  type ProgressStatus,
} from "@/lib/game";

// POST /api/progress/activity-run — submit one activity attempt.
//
// Persists a new `ActivityRun` (retries are unlimited — §6.1), then runs the
// pure XP/badge/unlock logic and persists any resulting `ModuleProgress` /
// `UserBadge` / `User.xp` updates. Returns the user's updated state so the
// client doesn't need a second round-trip to `GET /api/progress/state`.
//
// Auth required — no session => 401, no DB touched.
//
// Checkpoint gate (docs/lessons/LESSONS-LEARNED.md, 2026-07-05 — "logic engine
// correct != write path enforces it"): a passing `computeUnlockState` result
// for a module is the ONLY thing that may authorize a write here. We
// recompute it from the user's current `ModuleProgress`/`CheckpointResult`
// rows (same inputs `GET /api/progress/state` uses) inside the same
// transaction that will persist the run, and reject with 403 if the target
// module isn't currently writable (LOCKED or COMING_SOON).
const WRITABLE_MODULE_STATUSES: ModuleNavStatus[] = ["AVAILABLE", "IN_PROGRESS", "COMPLETED"];

/** Thrown (and caught below) to abort+rollback the transaction with a 403,
 * instead of the request's generic unhandled-error path. */
class ModuleNotWritableError extends Error {
  constructor(
    public readonly moduleId: string,
    public readonly status: ModuleNavStatus | undefined
  ) {
    super(`Module "${moduleId}" is not writable (status=${status ?? "unknown"})`);
  }
}

const ActivityRunRequestSchema = z.object({
  moduleId: z.string().min(1),
  activityId: z.string().min(1),
  score: z.number().int().min(0).max(100),
  passed: z.boolean(),
  payload: z.unknown().optional(),
  feedback: z.unknown().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = ActivityRunRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }
  const { moduleId, activityId, score, passed, payload, feedback } = parsed.data;

  const planets = getContentGraph();
  const located = findModuleById(planets, moduleId);
  if (!located) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }
  const activity = located.module.activities.find((a) => a.id === activityId);
  if (!activity) {
    return NextResponse.json({ error: "Unknown activity" }, { status: 404 });
  }

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      // Race-safety (docs/lessons/LESSONS-LEARNED.md, 2026-07-05 — "$transaction
      // default isolation does not stop check-then-act races"): serialize every
      // write this user makes to their own progress by taking a Postgres
      // *transaction-scoped* advisory lock keyed on userId before any read.
      // Concurrent requests from the SAME user queue up and run one at a time
      // (the lock auto-releases on commit/rollback — no manual unlock needed,
      // no deadlock risk since only one lock is ever held); concurrent
      // requests from DIFFERENT users still run fully in parallel (different
      // lock key). This makes the whole read-decide-write sequence below
      // (prior-run lookup, attempt numbering, first-pass XP, module/level
      // completion bonus, badge award) atomic in effect, without needing
      // SERIALIZABLE isolation + app-level retry loops.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

      // --- Checkpoint/unlock gate (must run AFTER the lock, so it observes a
      // consistent snapshot no concurrent request can invalidate before we
      // act on it) ----------------------------------------------------------
      const gateModuleProgress = await tx.moduleProgress.findMany({ where: { userId } });
      const gateCheckpointResults = await tx.checkpointResult.findMany({ where: { userId } });
      const gateUnlockState = computeUnlockState(
        planets,
        gateModuleProgress.map((p) => ({ moduleId: p.moduleId, status: p.status as ProgressStatus })),
        gateCheckpointResults.map((c) => ({ checkpointId: c.checkpointId, passed: c.passed }))
      );
      const currentModuleNavStatus = gateUnlockState.get(moduleId);
      if (!currentModuleNavStatus || !WRITABLE_MODULE_STATUSES.includes(currentModuleNavStatus)) {
        throw new ModuleNotWritableError(moduleId, currentModuleNavStatus);
      }

      const priorRunsRaw = await tx.activityRun.findMany({
        where: { userId, moduleId, activityId },
        select: { passed: true },
      });
      const priorRuns = priorRunsRaw.map((r) => ({ moduleId, activityId, passed: r.passed }));

      const xpDecision = decideActivityXp({
        activityXp: activity.xp,
        passed,
        priorRuns,
        moduleId,
        activityId,
      });

      // Attempt numbering is derived from `priorRunsRaw.length` read under the
      // per-user advisory lock above, so no two concurrent requests for this
      // user can observe the same count — but the DB-level
      // `@@unique([userId, moduleId, activityId, attempt])` constraint (see
      // prisma/schema.prisma) is kept as a hard backstop: if this create ever
      // raced anyway (e.g. a future refactor drops the lock), Postgres throws
      // a unique-violation instead of silently persisting a duplicate attempt.
      await tx.activityRun.create({
        data: {
          userId,
          moduleId,
          activityId,
          attempt: priorRunsRaw.length + 1,
          score,
          passed,
          payload: (payload ?? {}) as Prisma.InputJsonValue,
          ...(feedback !== undefined ? { feedback: feedback as Prisma.InputJsonValue } : {}),
        },
      });

      // --- Module completion ---------------------------------------------
      const moduleRuns = await tx.activityRun.findMany({
        where: { userId, moduleId },
        select: { activityId: true, passed: true },
      });
      const passingActivityIds = new Set(moduleRuns.filter((r) => r.passed).map((r) => r.activityId));
      const moduleActivityIds = located.module.activities.map((a) => a.id);
      const moduleNowComplete = isModuleComplete(moduleActivityIds, passingActivityIds);

      const existingModuleProgress = await tx.moduleProgress.findUnique({
        where: { userId_moduleId: { userId, moduleId } },
      });
      const moduleWasComplete = existingModuleProgress?.status === "COMPLETED";
      const moduleJustCompleted = moduleNowComplete && !moduleWasComplete;

      // --- Level completion (needs status of every module in the level) --
      const levelModuleIds = located.level.modules.map((m) => m.id);
      const otherModuleProgress = await tx.moduleProgress.findMany({
        where: { userId, moduleId: { in: levelModuleIds } },
      });
      const priorLevelStatus = new Map<string, string>(otherModuleProgress.map((p) => [p.moduleId, p.status]));
      const nextLevelStatus = new Map<string, string>(priorLevelStatus);
      nextLevelStatus.set(moduleId, moduleNowComplete ? "COMPLETED" : "IN_PROGRESS");

      const levelWasComplete = isLevelComplete(levelModuleIds, priorLevelStatus);
      const levelNowComplete = isLevelComplete(levelModuleIds, nextLevelStatus);
      const levelJustCompleted = levelNowComplete && !levelWasComplete;

      const rollupXp = computeRollupXp({ moduleJustCompleted, levelJustCompleted });
      const xpDelta = xpDecision.xpAwarded + rollupXp;
      const newModuleStatus = moduleNowComplete ? "COMPLETED" : "IN_PROGRESS";

      await tx.moduleProgress.upsert({
        where: { userId_moduleId: { userId, moduleId } },
        create: {
          userId,
          moduleId,
          status: newModuleStatus,
          xpEarned: xpDecision.xpAwarded + (moduleJustCompleted ? 100 : 0),
          startedAt: new Date(),
          completedAt: moduleNowComplete ? new Date() : null,
        },
        update: {
          status: newModuleStatus,
          xpEarned: { increment: xpDecision.xpAwarded + (moduleJustCompleted ? 100 : 0) },
          ...(moduleJustCompleted ? { completedAt: new Date() } : {}),
        },
      });

      if (xpDelta !== 0) {
        await tx.user.update({ where: { id: userId }, data: { xp: { increment: xpDelta } } });
      }

      // --- Badges (need status of every module across every planet) ------
      const allProgress = await tx.moduleProgress.findMany({ where: { userId } });
      const globalModuleStatus = new Map<string, string>(allProgress.map((p) => [p.moduleId, p.status]));
      globalModuleStatus.set(moduleId, newModuleStatus);

      const existingBadges = await tx.userBadge.findMany({ where: { userId } });
      const newlyEarnedBadgeIds = evaluateBadges({
        planets,
        moduleStatus: globalModuleStatus,
        existingBadgeIds: existingBadges.map((b) => b.badgeId),
      });
      for (const badgeId of newlyEarnedBadgeIds) {
        await tx.userBadge.create({ data: { userId, badgeId } });
      }

      // --- Final state to return ------------------------------------------
      const finalProgress = await tx.moduleProgress.findMany({ where: { userId } });
      const checkpointResults = await tx.checkpointResult.findMany({ where: { userId } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });

      const moduleStatusMap = computeUnlockState(
        planets,
        finalProgress.map((p) => ({ moduleId: p.moduleId, status: p.status as ProgressStatus })),
        checkpointResults.map((c) => ({ checkpointId: c.checkpointId, passed: c.passed }))
      );

      return {
        xp: user.xp,
        xpAwarded: xpDelta,
        moduleStatus: Object.fromEntries(moduleStatusMap),
        badges: [...existingBadges.map((b) => b.badgeId), ...newlyEarnedBadgeIds],
        newlyEarnedBadges: newlyEarnedBadgeIds,
      };
    });
  } catch (err) {
    if (err instanceof ModuleNotWritableError) {
      return NextResponse.json(
        { error: "Module is locked", moduleId: err.moduleId, status: err.status ?? "LOCKED" },
        { status: 403 }
      );
    }
    throw err;
  }

  // System notifications (docs/DESIGN.md §59.4) — deliberately OUTSIDE the
  // transaction above and after it has committed: a badge notification failing
  // must never roll back real progress/XP. `notifySystemEvent` also swallows
  // its own errors for the same reason.
  if (result.newlyEarnedBadges.length > 0) {
    const badgeTitles = new Map(getBadgeDefinitions().map((b) => [b.id, b.name]));
    for (const badgeId of result.newlyEarnedBadges) {
      await notifySystemEvent({
        userIds: [userId],
        title: `Bạn vừa nhận huy hiệu "${badgeTitles.get(badgeId) ?? badgeId}"`,
        body: "Mở hồ sơ để xem bộ sưu tập huy hiệu của bạn.",
        linkHref: "/profile",
      });
    }
  }

  return NextResponse.json(result, { status: 200 });
}
