import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyRoomMessage } from "@/lib/notifications";
import { getRoomAccess } from "@/lib/rooms/guard";

// GET/POST /api/rooms/[roomId]/messages (docs/DESIGN.md §59.5).
//
// Both verbs are gated by `getRoomAccess` -> 404 for non-members (never 403 —
// membership is private). Admins get no bypass.
const PAGE_SIZE = 100;
const MAX_BODY_LENGTH = 4000;

const PostSchema = z.object({
  body: z.string().min(1).max(MAX_BODY_LENGTH),
});

export async function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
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

  // Cursor is the LAST MESSAGE ID the client already has, not a timestamp: two
  // messages can share a millisecond, and a timestamp cursor would silently
  // drop one of them.
  const after = new URL(request.url).searchParams.get("after");
  let afterCreatedAt: Date | null = null;
  if (after) {
    const cursor = await prisma.roomMessage.findFirst({
      where: { id: after, roomId },
      select: { createdAt: true },
    });
    afterCreatedAt = cursor?.createdAt ?? null;
  }

  const rows = await prisma.roomMessage.findMany({
    where: {
      roomId,
      ...(afterCreatedAt ? { createdAt: { gt: afterCreatedAt } } : {}),
    },
    // Newest-N then reverse: without `after` we want the LAST 100, not the
    // first 100 ever posted.
    orderBy: { createdAt: afterCreatedAt ? "asc" : "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      body: true,
      createdAt: true,
      userId: true,
      user: { select: { name: true, email: true, image: true } },
    },
  });
  const ordered = afterCreatedAt ? rows : [...rows].reverse();

  return NextResponse.json({
    room: { id: access.room.id, name: access.room.name, description: access.room.description },
    messages: ordered.map((m) => ({
      id: m.id,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
      authorId: m.userId,
      authorName: m.user.name ?? m.user.email ?? "Ẩn danh",
      authorImage: m.user.image,
      mine: m.userId === userId,
    })),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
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
  if (access.room.archivedAt) {
    return NextResponse.json({ error: "Room is archived" }, { status: 409 });
  }

  const json = await request.json().catch(() => null);
  const parsed = PostSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }
  const body = parsed.data.body.trim();
  if (body.length === 0) {
    return NextResponse.json({ error: "Message is empty" }, { status: 400 });
  }

  const now = new Date();
  const [message, sender, otherMembers] = await prisma.$transaction([
    prisma.roomMessage.create({
      data: { roomId, userId, body },
      select: { id: true, body: true, createdAt: true },
    }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } }),
    prisma.roomMember.findMany({ where: { roomId, userId: { not: userId } }, select: { userId: true } }),
    // Sending is reading: keep the author's own cursor current so their own
    // message never counts as unread to themselves.
    prisma.roomMember.update({ where: { roomId_userId: { roomId, userId } }, data: { lastReadAt: now } }),
  ]);

  // Notifications are best-effort and OUTSIDE the message transaction: a
  // notification failure must never lose a message that was already sent.
  try {
    await notifyRoomMessage({
      roomId,
      roomName: access.room.name,
      senderName: sender.name ?? sender.email ?? "Ẩn danh",
      senderUserId: userId,
      recipientUserIds: otherMembers.map((m) => m.userId),
      preview: body,
    });
  } catch (err) {
    console.error("[rooms] failed to write ROOM_MESSAGE notifications", err);
  }

  return NextResponse.json(
    {
      message: {
        id: message.id,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
        authorId: userId,
        authorName: sender.name ?? sender.email ?? "Ẩn danh",
        mine: true,
      },
    },
    { status: 201 }
  );
}
