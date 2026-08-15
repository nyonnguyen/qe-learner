import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAiUsageStateForUser } from "@/lib/ai/usage-state";
import { TrackPicker } from "@/components/game/track-picker";
import { AiSettingsForm, type AiKeyProviderChoice } from "@/components/game/ai-settings-form";
import { LanguageSettingsForm } from "@/components/game/language-settings-form";

// Cài đặt — điểm chạm tối thiểu để đổi Track A/B bất kỳ lúc nào (docs/DESIGN.md
// §6.2, xác nhận 2026-07-04: track KHÔNG khoá nội dung, đổi tự do). Đây là
// trang settings tối giản cho Phase 1 — chưa cần đầy đủ hồ sơ/badge/profile
// (nằm ngoài phạm vi task này).
export default async function SettingsPage() {
  const session = await auth();
  const userId = session?.user?.id;

  // Middleware đã bảo vệ route này (xem middleware.ts matcher); defensive
  // fallback nếu vì lý do gì đó chạy tới đây mà không có session.
  if (!userId) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Bạn cần đăng nhập để xem trang này.</p>
      </div>
    );
  }

  const [user, aiUsage] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { track: true, name: true, email: true, aiKeyEncrypted: true, aiKeyProvider: true },
    }),
    getAiUsageStateForUser(userId),
  ]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <header>
        <p className="silkscreen">Cấu hình</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">Cài đặt</h1>
        <p className="font-mono text-sm text-ink-dim">{user.name ?? user.email}</p>
      </header>

      <section className="flex flex-col gap-3 panel rounded-2xl p-5">
        <div>
          <h2 className="font-heading text-lg font-semibold">Track học tập</h2>
          <p className="text-sm text-muted-foreground">
            Chỉ là gợi ý thứ tự hiển thị lộ trình — đổi tự do bất kỳ lúc nào, không ảnh hưởng module đã mở khoá.
          </p>
        </div>
        <TrackPicker mode="settings" initialTrack={user.track} />
      </section>

      {/* docs/DESIGN.md §50.4/§50.6 — lưu vào localStorage (không đổi
          Prisma/User). Font size/family đã CHUYỂN xuống thanh bottom bar
          (`DisplayQuickBar`, luôn hiện trên mọi trang) để có hiệu lực ngay
          không cần vào Settings — chỉ còn Ngôn ngữ ở đây. */}
      <LanguageSettingsForm />

      <AiSettingsForm
        initialConfigured={Boolean(user.aiKeyEncrypted)}
        initialProvider={(user.aiKeyProvider as AiKeyProviderChoice | null) ?? null}
        initialUsage={aiUsage}
      />
    </div>
  );
}
