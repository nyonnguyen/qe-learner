import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRoomAccess } from "@/lib/rooms/guard";
import { RoomChat } from "@/components/rooms/room-chat";

// /rooms/[roomId] (docs/DESIGN.md §59.5) — one room's chat.
//
// Gate: `getRoomAccess` -> `notFound()` for non-members. Same rule as the API
// (404, never 403 — membership is private), and admins get no bypass, so an
// admin who isn't a member sees exactly what a stranger sees.
export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  const { roomId } = await params;

  if (!userId) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Bạn cần đăng nhập để xem trang này.</p>
      </div>
    );
  }

  const access = await getRoomAccess(roomId, userId);
  if (!access) notFound();

  const members = await prisma.roomMember.findMany({
    where: { roomId },
    orderBy: { joinedAt: "asc" },
    select: { role: true, user: { select: { name: true, email: true } } },
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link href="/rooms" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Nhóm thảo luận
      </Link>
      <header>
        <h1 className="font-heading text-2xl font-semibold">{access.room.name}</h1>
        {access.room.description ? <p className="text-muted-foreground">{access.room.description}</p> : null}
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users className="size-3.5" aria-hidden />
          {members.map((m) => m.user.name ?? m.user.email ?? "Ẩn danh").join(", ")}
        </p>
        {access.room.archivedAt ? (
          <p className="mt-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            Nhóm này đã được lưu trữ — bạn vẫn đọc được lịch sử, nhưng không gửi thêm tin nhắn.
          </p>
        ) : null}
      </header>
      <RoomChat roomId={roomId} roomName={access.room.name} />
    </div>
  );
}
