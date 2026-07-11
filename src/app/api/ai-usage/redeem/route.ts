import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// POST /api/ai-usage/redeem — docs/DESIGN.md §26.5. Redeems an admin-issued
// AiExtensionCode, adding `grantsCalls` to the user's shared-key quota.
//
// Concurrency-safety (same pattern already used for the XP race — see
// docs/lessons/LESSONS-LEARNED.md [2026-07-05] and
// src/app/api/progress/activity-run/route.ts): the actual "claim" is a
// conditional `updateMany` inside a transaction, checking
// `redeemedByUserId: null` in the WHERE clause, then verifying exactly 1 row
// was affected before granting quota. A plain check-then-write (read code,
// check redeemedByUserId, then write) would let two concurrent requests both
// "win" the same code — this can't, because only one `updateMany` can ever
// match a still-NULL row.
const RedeemBodySchema = z.object({
  code: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = RedeemBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }
  const { code } = parsed.data;

  const existing = await prisma.aiExtensionCode.findUnique({ where: { code } });
  if (!existing) {
    return NextResponse.json({ error: "CODE_NOT_FOUND" }, { status: 404 });
  }
  if (existing.redeemedByUserId) {
    return NextResponse.json({ error: "CODE_ALREADY_REDEEMED" }, { status: 400 });
  }
  if (existing.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "CODE_EXPIRED" }, { status: 400 });
  }

  const claimed = await prisma.$transaction(async (tx) => {
    const claim = await tx.aiExtensionCode.updateMany({
      where: { code, redeemedByUserId: null },
      data: { redeemedByUserId: userId, redeemedAt: new Date() },
    });
    if (claim.count !== 1) {
      // Someone else redeemed it in the race window between our reads above
      // and this transaction.
      return false;
    }
    await tx.aiUsage.upsert({
      where: { userId },
      update: { quota: { increment: existing.grantsCalls } },
      create: { userId, usedCount: 0, quota: existing.grantsCalls },
    });
    return true;
  });

  if (!claimed) {
    return NextResponse.json({ error: "CODE_ALREADY_REDEEMED" }, { status: 409 });
  }

  return NextResponse.json({ redeemed: true, grantsCalls: existing.grantsCalls });
}
