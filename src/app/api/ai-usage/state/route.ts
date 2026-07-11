import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getAiUsageStateForUser } from "@/lib/ai/usage-state";

// GET /api/ai-usage/state — docs/DESIGN.md §26.5. Lets `/settings` show the
// current user their `usedCount/quota` on the shared key, or that they're on
// BYOK (unlimited, no quota to show).
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const state = await getAiUsageStateForUser(userId);
  return NextResponse.json(state);
}
