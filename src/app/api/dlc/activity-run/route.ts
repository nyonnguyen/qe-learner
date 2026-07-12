import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findModuleById, getDlcGraph } from "@/lib/content";
import { decideActivityXp, isModuleComplete, toDlcModuleStatus } from "@/lib/game";

// POST /api/dlc/activity-run — submit one DLC activity attempt
// (docs/DESIGN.md §46.4).
//
// Mirrors the write-path shape of `POST /api/progress/activity-run` (advisory
// transaction lock keyed on `userId` — same race-safety rationale, see
// docs/lessons/LESSONS-LEARNED.md 2026-07-05 — persists an `ActivityRun`,
// numbers `attempt` from prior runs) but is DELIBERATELY simpler per the DLC
// reward model: NO checkpoint/unlock gate (every DLC module is always
// writable — there is no `ModuleNotWritableError` here), NO badges, NO
// module/level completion bonus XP. Only: persist the run -> decide activity
// XP (first-pass-only, same pure `decideActivityXp` the core route uses) ->
// upsert `ModuleProgress` (COMPLETED once every activity in the module has a
// passing run, via the same pure `isModuleComplete`) -> credit `User.xp` by
// EXACTLY the activity XP awarded (no bonus) -> return the new DLC state.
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

  const planets = getDlcGraph();
  const located = findModuleById(planets, moduleId);
  if (!located) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }
  const activity = located.module.activities.find((a) => a.id === activityId);
  if (!activity) {
    return NextResponse.json({ error: "Unknown activity" }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    // Same race-safety rationale as the core route: serialize every write
    // this user makes to their own progress via a per-user advisory xact
    // lock (auto-released on commit/rollback).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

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

    // --- Module completion (no level/badge rollups for DLC) -------------
    const moduleRuns = await tx.activityRun.findMany({
      where: { userId, moduleId },
      select: { activityId: true, passed: true },
    });
    const passingActivityIds = new Set(moduleRuns.filter((r) => r.passed).map((r) => r.activityId));
    const moduleActivityIds = located.module.activities.map((a) => a.id);
    const moduleNowComplete = isModuleComplete(moduleActivityIds, passingActivityIds);
    const newModuleStatus = moduleNowComplete ? "COMPLETED" : "IN_PROGRESS";

    await tx.moduleProgress.upsert({
      where: { userId_moduleId: { userId, moduleId } },
      create: {
        userId,
        moduleId,
        status: newModuleStatus,
        xpEarned: xpDecision.xpAwarded,
        startedAt: new Date(),
        completedAt: moduleNowComplete ? new Date() : null,
      },
      update: {
        status: newModuleStatus,
        xpEarned: { increment: xpDecision.xpAwarded },
        ...(moduleNowComplete ? { completedAt: new Date() } : {}),
      },
    });

    // No module/level completion bonus, no badges (§46.3) — credit exactly
    // the activity XP just decided.
    if (xpDecision.xpAwarded !== 0) {
      await tx.user.update({ where: { id: userId }, data: { xp: { increment: xpDecision.xpAwarded } } });
    }

    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });

    return {
      xp: user.xp,
      xpAwarded: xpDecision.xpAwarded,
      moduleStatus: { [moduleId]: toDlcModuleStatus(newModuleStatus) },
      badges: [] as string[],
      newlyEarnedBadges: [] as string[],
    };
  });

  return NextResponse.json(result, { status: 200 });
}
