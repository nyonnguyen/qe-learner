import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encrypt } from "@/lib/crypto/secret-box";

// /api/settings/ai-key — BYOK AI key management (docs/DESIGN.md §26.5/§26.4).
//
// Iron rule: NO code path here (success, validation error, or otherwise) may
// ever return the encrypted-at-rest value or the plaintext key. `GET` only
// ever returns `{configured, provider}` — never `aiKeyEncrypted` itself.
const PutBodySchema = z.object({
  provider: z.enum(["claude", "gemini", "openai"]),
  apiKey: z.string().min(1),
});

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { aiKeyEncrypted: true, aiKeyProvider: true },
  });

  return NextResponse.json({ configured: Boolean(user.aiKeyEncrypted), provider: user.aiKeyProvider ?? null });
}

export async function PUT(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = PutBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const aiKeyEncrypted = encrypt(parsed.data.apiKey);
  await prisma.user.update({
    where: { id: userId },
    data: { aiKeyEncrypted, aiKeyProvider: parsed.data.provider },
  });

  return NextResponse.json({ configured: true, provider: parsed.data.provider });
}

export async function DELETE() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { aiKeyEncrypted: null, aiKeyProvider: null },
  });

  return NextResponse.json({ configured: false, provider: null });
}
