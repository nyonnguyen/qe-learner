import { NextResponse } from "next/server";

import { listLearners, requireAdmin } from "@/lib/admin/learners";

// GET /api/admin/learners (docs/DESIGN.md §59.6) — presence + progress rollup
// for every learner. Admin-only (401 -> 403, same order as §26.5).
//
// Also the polling source for the dashboard's live "online" column, so it stays
// a plain read with no side effects.
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json(
      { error: gate.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: gate.status }
    );
  }

  const learners = await listLearners();
  return NextResponse.json({
    learners,
    stats: {
      total: learners.length,
      online: learners.filter((l) => l.online).length,
      started: learners.filter((l) => l.completedModules > 0 || l.inProgressModules > 0).length,
      totalXp: learners.reduce((sum, l) => sum + l.xp, 0),
    },
  });
}
