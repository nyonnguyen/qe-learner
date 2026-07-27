import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin/learners";
import { getLearnerDetail } from "@/lib/admin/learner-detail";

// GET /api/admin/learners/[userId] (docs/DESIGN.md §59.6) — one learner's full
// progress detail. Admin-only; the page component calls `getLearnerDetail`
// directly (server-side), this route exists for the client-side refresh button
// and for scripted checks.
export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.status === 401 ? "Unauthorized" : "Forbidden" }, { status: gate.status });
  }

  const { userId } = await params;
  const detail = await getLearnerDetail(userId);
  if (!detail) {
    return NextResponse.json({ error: "Learner not found" }, { status: 404 });
  }
  return NextResponse.json({ learner: detail });
}
