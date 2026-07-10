import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// PATCH /api/user/track — set/change `User.track` (Track A/B).
//
// docs/DESIGN.md §6.2 (confirmed 2026-07-04): track is a DISPLAY-ORDER
// preference ONLY — it never gates content (`computeUnlockState` doesn't even
// take a track parameter) — and must be changeable at any time, not just
// during onboarding. This single endpoint backs both the onboarding track
// picker (first choice) and the settings page (change later); there is no
// separate "lock after first choice" logic here on purpose.
const TrackRequestSchema = z.object({
  track: z.enum(["A", "B"]),
});

export async function PATCH(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = TrackRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { track: parsed.data.track },
    select: { track: true },
  });

  return NextResponse.json({ track: user.track });
}
