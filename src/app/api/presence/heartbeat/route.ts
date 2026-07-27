import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { moduleIdFromPath } from "@/lib/presence";

// POST /api/presence/heartbeat (docs/DESIGN.md §59.3)
//
// ONE request per poll tick doing three jobs on purpose: record presence, count
// unread notifications, count unread messages per room. This runs on every
// `(game)` page every ~25s for every signed-in learner — splitting it into
// three endpoints would triple the DB load for a single tick.
//
// POST (not GET) because it writes. Auth required — 401, nothing touched.
const BodySchema = z.object({
  // The client sends its `pathname`; the moduleId is derived HERE
  // (`moduleIdFromPath`) so a client can't claim to be in a module it isn't.
  path: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(json ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const lastSeenModuleId = moduleIdFromPath(parsed.data.path);

  const [, unreadNotifications, memberships] = await Promise.all([
    prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date(), lastSeenModuleId },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.roomMember.findMany({
      where: { room: { archivedAt: null } , userId },
      select: { roomId: true, lastReadAt: true, room: { select: { id: true, name: true } } },
    }),
  ]);

  // Unread per room = messages newer than this member's `lastReadAt`, written
  // by someone else. One `groupBy` for all rooms rather than N counts.
  const rooms = await countUnreadPerRoom(userId, memberships);

  return NextResponse.json({ unreadNotifications, rooms });
}

async function countUnreadPerRoom(
  userId: string,
  memberships: { roomId: string; lastReadAt: Date | null; room: { id: string; name: string } }[]
) {
  if (memberships.length === 0) return [];

  // `lastReadAt` differs per room, so a single WHERE can't express "newer than
  // my own cursor" for all of them at once — but we can fetch the counts with
  // one grouped query per distinct cursor bucket by asking for the newest
  // message time + total per room and comparing in JS. Rooms are few (an
  // internal training cohort), messages per room are bounded by the group-by.
  const grouped = await prisma.roomMessage.groupBy({
    by: ["roomId"],
    where: {
      roomId: { in: memberships.map((m) => m.roomId) },
      userId: { not: userId },
    },
    _max: { createdAt: true },
  });
  const newestByRoom = new Map(grouped.map((g) => [g.roomId, g._max.createdAt]));

  // Only rooms whose newest foreign message is newer than the cursor need an
  // exact count — the rest are 0 without another query.
  const needsCount = memberships.filter((m) => {
    const newest = newestByRoom.get(m.roomId);
    if (!newest) return false;
    return !m.lastReadAt || newest > m.lastReadAt;
  });

  const counts = await Promise.all(
    needsCount.map(async (m) => ({
      roomId: m.roomId,
      unread: await prisma.roomMessage.count({
        where: {
          roomId: m.roomId,
          userId: { not: userId },
          ...(m.lastReadAt ? { createdAt: { gt: m.lastReadAt } } : {}),
        },
      }),
    }))
  );
  const unreadByRoom = new Map(counts.map((c) => [c.roomId, c.unread]));

  return memberships.map((m) => ({
    id: m.room.id,
    name: m.room.name,
    unread: unreadByRoom.get(m.roomId) ?? 0,
  }));
}
