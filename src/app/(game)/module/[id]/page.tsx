import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getContentGraph, findModuleById, toClientSafeModule } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { computeUnlockState, type ModuleNavStatus, type ProgressStatus } from "@/lib/game";
import { ModulePlayerClient } from "./module-player-client";

const WRITABLE_STATUSES: ModuleNavStatus[] = ["AVAILABLE", "IN_PROGRESS", "COMPLETED"];

// Module Player (§13.4 DESIGN.md) — server component.
//
// Checks unlock state SERVER-SIDE before rendering the player, using the
// exact same `computeUnlockState` engine (+ the same ModuleProgress /
// CheckpointResult inputs) as `GET /api/progress/state` and
// `POST /api/progress/activity-run` — per the 2026-07-05 lesson ("logic
// engine đúng không có nghĩa route/UI tự enforce nó"), this page does NOT
// trust that a module looked navigable elsewhere (e.g. it was rendered as a
// clickable `ModuleListItem` at some point in the past); it recomputes the
// gate itself. A LOCKED/COMING_SOON module renders a "locked" screen (this
// is a UI page, not an API route, so no hard 403) with the specific reason
// (Foundation Alert vs. plain sequencing lock) + a link back to the planet
// page. An unknown module id -> `notFound()`.
export default async function ModulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const locale = await getRequestLocale();
  const planets = getContentGraph(locale);
  const located = findModuleById(planets, id);
  if (!located) {
    notFound();
  }

  const session = await auth();
  const userId = session?.user?.id;

  // Middleware already guarantees a session for every route under (game) —
  // this is a defensive re-check (same spirit as GameLayout's own re-check
  // for the onboarding gate), not the primary enforcement mechanism.
  if (!userId) {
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

  const [progress, checkpoints] = await Promise.all([
    prisma.moduleProgress.findMany({ where: { userId } }),
    prisma.checkpointResult.findMany({ where: { userId } }),
  ]);

  const moduleStatus = computeUnlockState(
    planets,
    progress.map((p) => ({ moduleId: p.moduleId, status: p.status as ProgressStatus })),
    checkpoints.map((c) => ({ checkpointId: c.checkpointId, passed: c.passed }))
  );

  const status = moduleStatus.get(id);
  const isWritable = status !== undefined && WRITABLE_STATUSES.includes(status);

  if (!isWritable) {
    const checkpointId = located.module.checkpointId;
    const checkpointGated =
      Boolean(checkpointId) && checkpoints.find((c) => c.checkpointId === checkpointId)?.passed !== true;

    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">{located.module.title}</h1>
        {checkpointGated ? (
          <p
            role="alert"
            data-testid="foundation-alert"
            className="flex items-start gap-2 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-600 dark:text-amber-400"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Cần vượt qua Checkpoint nền tảng trước khi mở module này.
          </p>
        ) : status === "COMING_SOON" ? (
          <p className="flex items-start gap-2 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
            Hành tinh này chưa có nội dung — Sắp ra mắt.
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
            Hoàn thành module trước đó để mở khoá module này.
          </p>
        )}
        <Link
          href={`/planet/${located.planet.slug}`}
          className="w-fit text-primary underline underline-offset-4"
        >
          ← Về trang hành tinh
        </Link>
      </div>
    );
  }

  return (
    <ModulePlayerClient
      module={toClientSafeModule(located.module)}
      backHref={`/planet/${located.planet.slug}`}
      backLabel={located.module.title}
    />
  );
}
