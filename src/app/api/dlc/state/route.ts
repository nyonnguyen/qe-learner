import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDlcGraph, toClientSafeModule } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { toDlcModuleStatus } from "@/lib/game";

// GET /api/dlc/state — full DLC content graph (client-safe) + completion
// status for the signed-in user (docs/DESIGN.md §46.4).
//
// Deliberately NOT a thin wrapper around the core `computeUnlockState`
// engine (`GET /api/progress/state`) — DLC has no gate/checkpoint/badge, so
// every module is exposed as either "AVAILABLE" (not yet completed) or
// "COMPLETED" (`toDlcModuleStatus`), never LOCKED/COMING_SOON/IN_PROGRESS.
//
// Unlike `GET /api/progress/state` (which only ever returns ids/status, never
// display text), this endpoint's whole purpose is to serve the full
// renderable content (title/subtitle/etc. via `toClientSafeModule`) — so it
// needs `locale` (docs/DESIGN.md §51) even though no page currently fetches
// it (see module doc comment on `dlc/page.tsx`/`dlc/module/[id]/page.tsx`,
// which query Prisma/`getDlcGraph()` directly instead of this route today).
//
// Auth required — no session => 401, no DB touched.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const locale = await getRequestLocale();
  const planets = getDlcGraph(locale);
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
