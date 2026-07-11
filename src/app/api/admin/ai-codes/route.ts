import crypto from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";

// /api/admin/ai-codes — admin-only mã gia hạn management (docs/DESIGN.md
// §26.5). Gate: signed in (401 otherwise) AND `session.user.email` ∈
// `ADMIN_EMAILS` (403 otherwise) — no separate Role/RBAC table, matches the
// scope decision in §26.2.
const PostBodySchema = z.object({
  grantsCalls: z.number().int().positive(),
  expiresInDays: z.number().int().positive(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const codes = await prisma.aiExtensionCode.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ codes });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const json = await request.json().catch(() => null);
  const parsed = PostBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  // Collision-resistant random code (not a short/guessable one) — 9 random
  // bytes -> 12-char base64url string.
  const code = crypto.randomBytes(9).toString("base64url");
  const expiresAt = new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000);

  const created = await prisma.aiExtensionCode.create({
    data: {
      code,
      grantsCalls: parsed.data.grantsCalls,
      createdByUserId: session.user.id,
      expiresAt,
    },
  });

  // Plaintext code returned exactly once, right here — never shown again.
  return NextResponse.json({
    code: created.code,
    grantsCalls: created.grantsCalls,
    createdAt: created.createdAt,
    expiresAt: created.expiresAt,
  });
}
