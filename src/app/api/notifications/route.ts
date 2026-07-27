import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeInternalHref } from "@/lib/notifications/link";

// GET /api/notifications (docs/DESIGN.md §59.4) — the signed-in user's own
// notifications, newest first. No `userId` parameter exists on purpose: a user
// can only ever read their own list.
const PAGE_SIZE = 50;

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);

  return NextResponse.json({
    unread,
    notifications: rows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      // Second validation gate (§59.4): even a row already in the DB gets its
      // href re-checked on the way out, so a link written by an older/buggier
      // code path can never reach the browser as an `<a href>`.
      linkHref: safeInternalHref(n.linkHref),
      read: n.readAt !== null,
      createdAt: n.createdAt.toISOString(),
    })),
  });
}
