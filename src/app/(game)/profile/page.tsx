import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBadgeDefinitions } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { buildBadgeCollection } from "@/lib/game";
import { XpBar } from "@/components/game/xp-bar";
import { BadgeGrid } from "@/components/game/badge-grid";

// Hồ sơ người dùng — gộp badge collection (§15.4 DESIGN.md, 2026-07-09):
// tên/email, track hiện tại, tổng XP + XpBar, lưới toàn bộ badge. Server
// component, cùng pattern bảo vệ route như `/settings` (middleware đã bảo vệ
// `/profile/:path*`; fallback phòng thủ dưới đây chỉ cho trường hợp lạ).
// Không tách riêng `/badges` — theo đúng quyết định trong §15.4.
export default async function ProfilePage() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Bạn cần đăng nhập để xem trang này.</p>
      </div>
    );
  }

  const [user, userBadges] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, email: true, track: true, xp: true },
    }),
    prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true } }),
  ]);

  const earnedBadgeIds = userBadges.map((b) => b.badgeId);
  const locale = await getRequestLocale();
  const badgeCollection = buildBadgeCollection(getBadgeDefinitions(locale), earnedBadgeIds);
  const earnedCount = badgeCollection.filter((b) => b.earned).length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold">Hồ sơ</h1>
        <p className="text-lg font-medium">{user.name ?? user.email}</p>
        <p className="text-sm text-muted-foreground">
          {user.email} · Track {user.track ?? "chưa chọn"}
        </p>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-lg font-semibold">Kinh nghiệm (XP)</h2>
        <XpBar xp={user.xp} />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-lg font-semibold">
          Huy hiệu ({earnedCount}/{badgeCollection.length})
        </h2>
        <BadgeGrid badges={badgeCollection} />
      </section>
    </div>
  );
}
