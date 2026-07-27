import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin/learners";
import { prisma } from "@/lib/db";
import { createNotifications } from "@/lib/notifications";

// POST /api/admin/rooms/[roomId]/members (docs/DESIGN.md §59.6) — add/remove
// members. Admin-only.
const BodySchema = z.object({
  action: z.enum(["add", "remove"]),
  userIds: z.array(z.string().min(1)).min(1).max(1000),
});

export async function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.status === 401 ? "Unauthorized" : "Forbidden" }, { status: gate.status });
  }

  const { roomId } = await params;
  const room = await prisma.discussionRoom.findUnique({ where: { id: roomId }, select: { id: true, name: true } });
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const json = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }
  const { action, userIds } = parsed.data;

  if (action === "add") {
    const existingUsers = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } });
    const alreadyMembers = await prisma.roomMember.findMany({
      where: { roomId, userId: { in: userIds } },
      select: { userId: true },
    });
    const alreadySet = new Set(alreadyMembers.map((m) => m.userId));
    const toAdd = existingUsers.map((u) => u.id).filter((id) => !alreadySet.has(id));

    if (toAdd.length > 0) {
      await prisma.roomMember.createMany({
        data: toAdd.map((userId) => ({ roomId, userId, role: "MEMBER" as const })),
      });
      await createNotifications({
        userIds: toAdd,
        type: "ADMIN_MESSAGE",
        title: `Bạn được thêm vào nhóm thảo luận "${room.name}"`,
        body: "Bấm để mở nhóm và bắt đầu thảo luận với các học viên khác.",
        linkHref: `/rooms/${roomId}`,
        createdByUserId: gate.userId,
      });
    }
    return NextResponse.json({ added: toAdd.length });
  }

  // Removing a member also clears that room's coalesced notification — a
  // learner who no longer has access must not keep a bell pointing at a room
  // that now 404s for them.
  const removed = await prisma.roomMember.deleteMany({ where: { roomId, userId: { in: userIds } } });
  await prisma.notification.deleteMany({
    where: { userId: { in: userIds }, dedupeKey: `room:${roomId}` },
  });

  return NextResponse.json({ removed: removed.count });
}
