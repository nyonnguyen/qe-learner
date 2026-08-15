import Link from "next/link";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDlcGraph } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { toDlcModuleStatus } from "@/lib/game";

// DLC list page (docs/DESIGN.md §46.5) — server component, separate from the
// orbital `/map` on purpose (see §46.1: `PlanetMap` hard-codes exactly 6 node
// positions). Reads `getDlcGraph()` (a directory tree completely separate
// from the 6 Hành Tinh chính's content root — §46.2) and, like
// `module/[id]/page.tsx`, queries `ModuleProgress` directly (rather than
// calling its own sibling `GET /api/dlc/state` route) to render each
// module's completion status. Every module here is always navigable — DLC
// has no gate/checkpoint, so there is no "locked" state to render.
export default async function DlcPage() {
  const locale = await getRequestLocale();
  const planets = getDlcGraph(locale);

  const session = await auth();
  const userId = session?.user?.id;
  const moduleIds = planets.flatMap((p) => p.levels.flatMap((l) => l.modules.map((m) => m.id)));
  const progress =
    userId && moduleIds.length > 0
      ? await prisma.moduleProgress.findMany({ where: { userId, moduleId: { in: moduleIds } } })
      : [];
  const statusByModuleId = new Map(progress.map((p) => [p.moduleId, p.status]));

  if (planets.length === 0) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">DLC — Nội dung mở rộng</h1>
        <p className="text-muted-foreground">Chưa có nội dung DLC nào — Sắp ra mắt.</p>
        <Link href="/map" className="w-fit text-primary underline underline-offset-4">
          ← Về bản đồ hành tinh
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <Link href="/map" className="w-fit text-sm text-muted-foreground hover:text-foreground">
        ← Bản đồ hành tinh
      </Link>
      <header className="flex flex-col gap-2">
        <p className="silkscreen">Gói bổ sung</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          DLC — Nội dung mở rộng
        </h1>
        <p className="text-ink-dim">
          Nội dung tự do, không bắt buộc — chơi theo thứ tự bất kỳ, không có huy hiệu hay khoá.
        </p>
      </header>

      {[...planets]
        .sort((a, b) => a.order - b.order)
        .map((planet) => (
          <section key={planet.id} className="flex flex-col gap-4">
            <div>
              <h2 className="font-heading text-xl font-semibold">{planet.title}</h2>
              <p className="text-sm text-muted-foreground">{planet.subtitle}</p>
            </div>
            {[...planet.levels]
              .sort((a, b) => a.order - b.order)
              .map((level) => (
                <div key={level.id} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-muted-foreground">{level.title}</h3>
                  <div className="flex flex-col gap-2">
                    {[...level.modules]
                      .sort((a, b) => a.order - b.order)
                      .map((mod) => {
                        const status = toDlcModuleStatus(statusByModuleId.get(mod.id));
                        return (
                          <Link
                            key={mod.id}
                            href={`/dlc/module/${mod.id}`}
                            data-testid="dlc-module-item"
                            data-status={status}
                            className="flex items-center justify-between gap-3 panel p-4 transition-colors hover:bg-muted/40"
                          >
                            <span className="font-medium">{mod.title}</span>
                            <span
                              className={
                                status === "COMPLETED"
                                  ? "shrink-0 rounded-full bg-ok/15 px-2 py-0.5 text-xs font-medium text-ok"
                                  : "shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                              }
                            >
                              {status === "COMPLETED" ? "Hoàn thành" : "Chưa hoàn thành"}
                            </span>
                          </Link>
                        );
                      })}
                  </div>
                </div>
              ))}
          </section>
        ))}
    </div>
  );
}
