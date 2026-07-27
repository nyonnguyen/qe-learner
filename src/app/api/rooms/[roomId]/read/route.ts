import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRoomAccess } from "@/lib/rooms/guard";

// POST /api/rooms/[roomId]/read (docs/DESIGN.md §59.5) — "I've seen this room".
// Moves the member's `lastReadAt` cursor (the single source of truth for unread
// counts) AND clears the coalesced `ROOM_MESSAGE` notification for this room,
// so the bell badge and the room blink clear together instead of one lingering.
export async function POST(_request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await params;
  const access = await getRoomAccess(roomId, userId);
  if (!access) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const now = new Date();
  await Promise.all([
    prisma.roomMember.update({ where: { roomId_userId: { roomId, userId } }, data: { lastReadAt: now } }),
    prisma.notification.updateMany({
      where: { userId, dedupeKey: `room:${roomId}`, readAt: null },
      data: { readAt: now },
    }),
  ]);

  return NextResponse.json({ ok: true, readAt: now.toISOString() });
}
