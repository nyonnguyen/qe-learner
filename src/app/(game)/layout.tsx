import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { GameNav } from "@/components/game/game-nav";
import { DisplayQuickBar } from "@/components/game/display-quick-bar";
import { QueryProvider } from "@/components/game/query-provider";

// Shell for the signed-in "game" experience (map, planet, module, settings).
// `middleware.ts` already guarantees a session exists for every route this
// layout wraps; this layout ADDITIONALLY enforces the one-time onboarding
// gate: if `User.track` is still unset, send the user to `/onboarding` first
// (a top-level route OUTSIDE this route group on purpose — see
// src/app/onboarding/page.tsx — so this redirect can never loop back into
// itself).
export default async function GameLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const userId = session?.user?.id;

  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { track: true } });
    if (user && user.track === null) {
      redirect("/onboarding");
    }
  }

  return (
    <QueryProvider>
      <div className="flex min-h-screen flex-col">
        <GameNav />
        <main className="flex-1 px-4 py-6 pb-24 sm:px-8 sm:pb-20">{children}</main>
        <DisplayQuickBar />
      </div>
    </QueryProvider>
  );
}
