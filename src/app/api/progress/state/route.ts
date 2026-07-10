import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getContentGraph } from "@/lib/content";
import { computeUnlockState, type ProgressStatus } from "@/lib/game";

// GET /api/progress/state — full unlock/XP/badge state for the signed-in
// user. Auth required (Auth.js JWT session, see docs/lessons/LESSONS-LEARNED.md
// JWT-session note) — no session => 401, no DB touched.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const planets = getContentGraph();

  const [user, progress, badges, checkpoints] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.moduleProgress.findMany({ where: { userId } }),
    prisma.userBadge.findMany({ where: { userId } }),
    prisma.checkpointResult.findMany({ where: { userId } }),
  ]);

  const moduleStatus = computeUnlockState(
    planets,
    progress.map((p) => ({ moduleId: p.moduleId, status: p.status as ProgressStatus })),
    checkpoints.map((c) => ({ checkpointId: c.checkpointId, passed: c.passed }))
  );

  return NextResponse.json({
    xp: user.xp,
    track: user.track,
    moduleStatus: Object.fromEntries(moduleStatus),
    badges: badges.map((b) => b.badgeId),
    checkpoints: Object.fromEntries(checkpoints.map((c) => [c.checkpointId, c.passed])),
  });
}
