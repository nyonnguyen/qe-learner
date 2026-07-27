import { prisma } from "@/lib/db";

// Room authorization (docs/DESIGN.md §59.5) — the ONE gate every
// `/api/rooms/[roomId]/*` route must pass through.
//
// Two deliberate properties:
//  1. A missing `RoomMember` row => the caller gets **404**, not 403. A 403
//     confirms the room exists; membership itself is private information.
//  2. Being an admin grants NOTHING here. An admin who wants to read a room
//     adds themselves as a member — which leaves a visible `RoomMember` row —
//     rather than silently reading everyone's chat through a backdoor.

export interface RoomAccess {
  roomId: string;
  memberId: string;
  role: "OWNER" | "MEMBER";
  lastReadAt: Date | null;
  room: { id: string; name: string; description: string | null; archivedAt: Date | null };
}

export async function getRoomAccess(roomId: string, userId: string): Promise<RoomAccess | null> {
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId } },
    select: {
      id: true,
      role: true,
      lastReadAt: true,
      room: { select: { id: true, name: true, description: true, archivedAt: true } },
    },
  });
  if (!member) return null;
  return {
    roomId,
    memberId: member.id,
    role: member.role,
    lastReadAt: member.lastReadAt,
    room: member.room,
  };
}
