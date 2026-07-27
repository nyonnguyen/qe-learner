import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin/learners";
import { prisma } from "@/lib/db";
import { createNotifications } from "@/lib/notifications";

// GET/POST /api/admin/rooms (docs/DESIGN.md §59.5/§59.6) — admin-only room
// management. Only an admin may create a room; learners cannot (§59.8).
const CreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  /** Members to seed the room with (the creating admin is always added). */
  userIds: z.array(z.string().min(1)).max(1000).optional(),
});

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.status === 401 ? "Unauthorized" : "Forbidden" }, { status: gate.status });
  }

  const rooms = await prisma.discussionRoom.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      createdAt: true,
      archivedAt: true,
      _count: { select: { members: true, messages: true } },
      members: {
        select: { userId: true, role: true, user: { select: { name: true, email: true } } },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  return NextResponse.json({
    rooms: rooms.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      createdAt: r.createdAt.toISOString(),
      archived: r.archivedAt !== null,
      memberCount: r._count.members,
      messageCount: r._count.messages,
      members: r.members.map((m) => ({
        userId: m.userId,
        role: m.role,
        label: m.user.name ?? m.user.email ?? m.userId,
      })),
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.status === 401 ? "Unauthorized" : "Forbidden" }, { status: gate.status });
  }

  const json = await request.json().catch(() => null);
  const parsed = CreateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const requested = parsed.data.userIds ?? [];
  const existing = await prisma.user.findMany({ where: { id: { in: requested } }, select: { id: true } });
  const memberIds = new Set(existing.map((u) => u.id));
  // The creating admin joins as OWNER — an admin reading the room is a visible
  // `RoomMember` row, never a silent backdoor (§59.5).
  memberIds.delete(gate.userId);

  const room = await prisma.discussionRoom.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      createdByUserId: gate.userId,
      members: {
        create: [
          { userId: gate.userId, role: "OWNER" },
          ...[...memberIds].map((userId) => ({ userId, role: "MEMBER" as const })),
        ],
      },
    },
    select: { id: true, name: true },
  });

  // Tell the invited learners they're in — otherwise a new room is invisible
  // until they happen to open the rooms page.
  if (memberIds.size > 0) {
    await createNotifications({
      userIds: [...memberIds],
      type: "ADMIN_MESSAGE",
      title: `Bạn được thêm vào nhóm thảo luận "${room.name}"`,
      body: "Bấm để mở nhóm và bắt đầu thảo luận với các học viên khác.",
      linkHref: `/rooms/${room.id}`,
      createdByUserId: gate.userId,
    });
  }

  return NextResponse.json({ room }, { status: 201 });
}
