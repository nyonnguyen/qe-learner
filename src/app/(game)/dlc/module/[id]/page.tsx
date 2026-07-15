import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/lib/auth";
import { getDlcGraph, findModuleById, toClientSafeModule } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { ModulePlayerClient } from "@/app/(game)/module/[id]/module-player-client";

// DLC module player page (docs/DESIGN.md §46.5) — mirrors
// `module/[id]/page.tsx` but looks up the module via `getDlcGraph()` instead
// of `getContentGraph()`, and DELIBERATELY has no unlock check: every DLC
// module is always writable (§46.3/§46.4 — no gate/checkpoint), so there is
// no "locked" screen to render here. Unknown module id -> `notFound()`.
export default async function DlcModulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const locale = await getRequestLocale();
  const planets = getDlcGraph(locale);
  const located = findModuleById(planets, id);
  if (!located) {
    notFound();
  }

  // Middleware already guarantees a session for every route under (game),
  // including `/dlc/:path*` — this is a defensive re-check (same spirit as
  // the main module page), not the primary enforcement mechanism.
  const session = await auth();
  if (!session?.user?.id) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">Cần đăng nhập</h1>
        <p className="text-muted-foreground">Vui lòng đăng nhập để vào module này.</p>
        <Link href="/auth/signin" className="w-fit text-primary underline underline-offset-4">
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <ModulePlayerClient
      module={toClientSafeModule(located.module)}
      backHref="/dlc"
      backLabel="DLC"
      activityRunEndpoint="/api/dlc/activity-run"
    />
  );
}
