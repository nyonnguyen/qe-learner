import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { listLearners, requireAdmin } from "@/lib/admin/learners";
import { RoomsAdminClient } from "./rooms-admin-client";

// /admin/rooms (docs/DESIGN.md §59.6) — tạo nhóm thảo luận + quản lý thành viên.
// Chỉ admin tạo được nhóm (§59.8: học viên không tự tạo).
export default async function AdminRoomsPage() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">
          {gate.status === 401 ? "Bạn cần đăng nhập để xem trang này." : "Không có quyền truy cập."}
        </p>
      </div>
    );
  }

  const learners = await listLearners();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link href="/admin" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Bảng điều khiển Admin
      </Link>
      <header>
        <h1 className="font-heading text-2xl font-semibold">Nhóm thảo luận</h1>
        <p className="text-muted-foreground">
          Tạo nhóm và thêm học viên. Học viên được thêm sẽ nhận thông báo kèm link mở nhóm.
        </p>
      </header>
      <RoomsAdminClient
        learners={learners.map((l) => ({ id: l.id, label: l.name ?? l.email ?? l.id, online: l.online }))}
      />
    </div>
  );
}
