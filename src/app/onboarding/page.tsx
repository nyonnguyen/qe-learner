import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TrackPicker } from "@/components/game/track-picker";

// Onboarding — chọn Track A/B lần đầu (docs/DESIGN.md §8 "Onboarding lần đầu").
//
// ASSUMPTION (flagged for QA/PM): task spec leaves the exact route to dev's
// judgement ("src/app/(game)/onboarding/ or similar"). Chosen here as a
// TOP-LEVEL route (`src/app/onboarding`, sibling of the `(game)` route group)
// rather than nested inside `(game)`, specifically so `(game)/layout.tsx`'s
// "redirect to /onboarding if track is unset" check can never redirect into
// itself (a route under `(game)` would re-trigger the same layout check).
// `middleware.ts` protects this route the same way as `(game)/*`.
export default async function OnboardingPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/auth/signin?callbackUrl=%2Fonboarding");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { track: true } });
  // Onboarding is a ONE-TIME first-login prompt — once a track is chosen,
  // send returning visitors straight to the map. Changing track later is the
  // settings page's job (`(game)/settings`), not this one.
  if (user.track !== null) {
    redirect("/map");
  }

  return (
    // The board substrate comes from `body` (globals.css, §60) — no per-page
    // backdrop element needed.
    <div className="relative min-h-screen overflow-hidden">
      <div className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 p-8">
        <header className="flex flex-col items-center gap-2 text-center">
          <p className="silkscreen">Khởi tạo lộ trình</p>
          <h1 className="font-heading text-3xl font-semibold text-ink sm:text-4xl">Chọn lộ trình học của bạn</h1>
          <p className="max-w-xl text-ink-dim">
            Track A hay B chỉ là gợi ý thứ tự hiển thị lộ trình — bạn có thể đổi lại bất kỳ lúc nào trong Cài đặt,
            không ảnh hưởng tới nội dung đã mở khoá.
          </p>
        </header>
        <TrackPicker mode="onboarding" />
      </div>
    </div>
  );
}
