import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// POST /api/notifications/read — mark one notification, or all of them, read.
//
// `{ all: true }` or `{ id: "..." }`. The `where` ALWAYS includes the caller's
// own `userId`, so passing someone else's notification id updates 0 rows
// instead of touching their data (that's why this is an `updateMany` on
// `{ id, userId }` and not an `update` on `{ id }`).
const BodySchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ id: z.string().min(1) }),
]);

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const now = new Date();
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
      ...("id" in parsed.data ? { id: parsed.data.id } : {}),
    },
    data: { readAt: now },
  });

  return NextResponse.json({ updated: result.count });
}
