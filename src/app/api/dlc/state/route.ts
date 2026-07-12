import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDlcGraph, toClientSafeModule } from "@/lib/content";
import { toDlcModuleStatus } from "@/lib/game";

// GET /api/dlc/state — full DLC content graph (client-safe) + completion
// status for the signed-in user (docs/DESIGN.md §46.4).
//
// Deliberately NOT a thin wrapper around the core `computeUnlockState`
// engine (`GET /api/progress/state`) — DLC has no gate/checkpoint/badge, so
// every module is exposed as either "AVAILABLE" (not yet completed) or
// "COMPLETED" (`toDlcModuleStatus`), never LOCKED/COMING_SOON/IN_PROGRESS.
//
// Auth required — no session => 401, no DB touched.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const planets = getDlcGraph();
  const moduleIds = planets.flatMap((p) => p.levels.flatMap((l) => l.modules.map((m) => m.id)));

  const progress = moduleIds.length > 0 ? await prisma.moduleProgress.findMany({ where: { userId, moduleId: { in: moduleIds } } }) : [];
  const statusByModuleId = new Map(progress.map((p) => [p.moduleId, p.status]));

  const moduleStatus = Object.fromEntries(moduleIds.map((id) => [id, toDlcModuleStatus(statusByModuleId.get(id))]));

  const clientSafePlanets = planets.map((planet) => ({
    ...planet,
    levels: planet.levels.map((level) => ({
      ...level,
      modules: level.modules.map((mod) => toClientSafeModule(mod)),
    })),
  }));

  return NextResponse.json({
    planets: clientSafePlanets,
    moduleStatus,
  });
}
