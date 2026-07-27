import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getProgressStateForUser } from "@/lib/api/progress-state-server";

// GET /api/progress/state — full unlock/XP/badge state for the signed-in
// user. Auth required (Auth.js JWT session, see docs/lessons/LESSONS-LEARNED.md
// JWT-session note) — no session => 401, no DB touched.
//
// Computation itself lives in `getProgressStateForUser` (docs/DESIGN.md
// §55.3) — extracted so `map`/`planet` `page.tsx` can call the exact same
// logic server-side, in parallel with `getContentGraph()`, instead of
// waiting for this route over the network after hydration.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const state = await getProgressStateForUser(userId);
  return NextResponse.json(state);
}
