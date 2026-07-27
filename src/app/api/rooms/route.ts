import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// GET /api/rooms (docs/DESIGN.md §59.5) — rooms the signed-in user is a member
// of. There is no "list all rooms" for a normal learner: rooms you're not in
// are invisible, not merely un-openable (see `src/lib/rooms/guard.ts`).
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memberships = await prisma.roomMember.findMany({
    where: { userId, room: { archivedAt: null } },
    select: {
      lastReadAt: true,
      room: {
        select: {
          id: true,
          name: true,
          description: true,
          _count: { select: { members: true, messages: true } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { body: true, createdAt: true, user: { select: { name: true, email: true } } },
          },
        },
      },
    },
  });

  const rooms = await Promise.all(
    memberships.map(async (m) => {
      const unread = await prisma.roomMessage.count({
        where: {
          roomId: m.room.id,
          userId: { not: userId },
          ...(m.lastReadAt ? { createdAt: { gt: m.lastReadAt } } : {}),
        },
      });
      const last = m.room.messages[0];
      return {
        id: m.room.id,
        name: m.room.name,
        description: m.room.description,
        memberCount: m.room._count.members,
        messageCount: m.room._count.messages,
        unread,
        lastMessage: last
          ? {
              body: last.body.slice(0, 160),
              author: last.user.name ?? last.user.email ?? "Ẩn danh",
              createdAt: last.createdAt.toISOString(),
            }
          : null,
      };
    })
  );

  // Rooms with unread first, then most recent activity — the order a learner
  // actually wants when they open the page after being away.
  rooms.sort((a, b) => {
    if ((b.unread > 0 ? 1 : 0) !== (a.unread > 0 ? 1 : 0)) return (b.unread > 0 ? 1 : 0) - (a.unread > 0 ? 1 : 0);
    const at = a.lastMessage?.createdAt ?? "";
    const bt = b.lastMessage?.createdAt ?? "";
    return bt.localeCompare(at);
  });

  return NextResponse.json({ rooms });
}
