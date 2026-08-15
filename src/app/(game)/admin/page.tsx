import Link from "next/link";
import { KeyRound, MessagesSquare } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { listLearners, requireAdmin } from "@/lib/admin/learners";
import { getContentGraph, getDlcGraph } from "@/lib/content";
import { cn } from "@/lib/utils";
import { AdminDashboardClient, type RecommendTarget } from "./admin-dashboard-client";

// /admin (docs/DESIGN.md §59.6) — theo dõi học viên (online, tiến độ, đang học
// module nào) + gửi thông báo/recommend. Gate `requireAdmin()` ngay trong page
// component, đúng pattern /admin/ai-codes (§26.7): middleware chỉ đảm bảo ĐÃ
// ĐĂNG NHẬP.
//
// Trang này (và mọi trang /admin/*) chỉ có tiếng Việt — quyết định phạm vi
// §59.7: công cụ nội bộ cho 1-3 admin, không đi qua `useT()`.
export default async function AdminDashboardPage() {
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

  // Danh sách module thật để admin chọn deep link (không phải gõ tay
  // "/module/2.1.3"). Render sẵn vào page — không cần API riêng.
  const targets: RecommendTarget[] = [];
  for (const [graph, isDlc] of [
    [getContentGraph(), false],
    [getDlcGraph(), true],
  ] as const) {
    for (const planet of graph) {
      for (const level of planet.levels) {
        for (const mod of level.modules) {
          targets.push({
            href: isDlc ? `/dlc/module/${mod.id}` : `/module/${mod.id}`,
            label: `${mod.id} — ${mod.title}`,
            group: `${isDlc ? "DLC" : "Hành Tinh"}: ${planet.title} / ${level.title}`,
          });
        }
      }
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="silkscreen">Trạm điều khiển</p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">Bảng điều khiển Admin</h1>
          <p className="text-ink-dim">
            Theo dõi học viên đang online, tiến độ học, và gửi thông báo/gợi ý bài học.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/rooms" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
            <MessagesSquare className="size-4" aria-hidden />
            Nhóm thảo luận
          </Link>
          <Link href="/admin/ai-codes" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
            <KeyRound className="size-4" aria-hidden />
            Mã gia hạn AI
          </Link>
        </div>
      </header>

      <AdminDashboardClient initialLearners={learners} targets={targets} />
    </div>
  );
}
