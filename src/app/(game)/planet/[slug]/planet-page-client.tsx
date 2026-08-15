"use client";

import Link from "next/link";
import type { CSSProperties } from "react";

import type { Planet } from "@/schemas/content";
import { useProgressState, type ProgressStateResponse } from "@/lib/api/progress-state";
import { ModuleListItem } from "@/components/game/module-list-item";
import { getPlanetAccentVar } from "@/components/game/planet-theme";

export interface PlanetPageClientProps {
  slug: string;
  /** Looked up server-side (`page.tsx`) — `getContentGraph()` touches
   * `node:fs` (docs/DESIGN.md §17) and must never be called from a "use
   * client" component (breaks the client bundle). */
  planet: Planet | null;
  /** Computed server-side (`page.tsx`, via `getProgressStateForUser`, in
   * parallel with `getContentGraph()`) and seeded into `useProgressState`'s
   * TanStack Query cache (docs/DESIGN.md §55.3) — see `MapPageClient`'s prop
   * of the same name for the full rationale. */
  initialProgressState?: ProgressStateResponse | null;
}

export function PlanetPageClient({ slug, planet, initialProgressState }: PlanetPageClientProps) {
  const { data, isLoading, isError, error } = useProgressState(initialProgressState ?? undefined);

  if (!planet) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">Không tìm thấy hành tinh</h1>
        <p className="text-muted-foreground">
          Hành tinh &quot;{slug}&quot; không tồn tại hoặc chưa có nội dung.
        </p>
        <Link href="/map" className="text-primary underline underline-offset-4">
          ← Về bản đồ hành tinh
        </Link>
      </div>
    );
  }

  // §6.5: a planet with zero levels has no content authored yet (COMING_SOON)
  // — even if someone navigates here directly by URL, it must not render a
  // (nonexistent) level/module list.
  if (planet.levels.length === 0) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">{planet.title}</h1>
        <p className="text-muted-foreground">Hành tinh này chưa có nội dung — Sắp ra mắt.</p>
        <Link href="/map" className="text-primary underline underline-offset-4">
          ← Về bản đồ hành tinh
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <p className="text-muted-foreground" aria-busy="true">
        Đang tải tiến độ…
      </p>
    );
  }

  if (isError || !data) {
    return (
      <p role="alert" className="text-destructive">
        Không tải được tiến độ: {error instanceof Error ? error.message : "lỗi không xác định"}
      </p>
    );
  }

  const accent = getPlanetAccentVar(planet.theme, planet.order);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <Link href="/map" className="w-fit text-sm text-ink-dim transition-colors hover:text-signal">
        ← Bản đồ hành tinh
      </Link>
      <header className="flex flex-col gap-2">
        {/* The planet's own accent, as a lit bar — the same colour its node
            carries on the map, so arriving here confirms where you are. */}
        <span
          className="h-1.5 w-16 rounded-full"
          style={
            {
              background: accent,
              boxShadow: `0 0 18px 2px color-mix(in oklch, ${accent} 45%, transparent)`,
            } as CSSProperties
          }
        />
        <p className="silkscreen">Hành tinh {planet.order}</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{planet.title}</h1>
        <p className="text-ink-dim">{planet.subtitle}</p>
      </header>

      {[...planet.levels]
        .sort((a, b) => a.order - b.order)
        .map((level) => (
          <section key={level.id} className="flex flex-col gap-3">
            <div>
              <p className="silkscreen">Level {level.order}</p>
              <h2 className="font-heading text-lg font-semibold text-ink">{level.title}</h2>
              <p className="text-sm text-ink-dim">{level.objective}</p>
            </div>
            <div className="flex flex-col gap-2">
              {[...level.modules]
                .sort((a, b) => a.order - b.order)
                .map((mod) => {
                  const status = data.moduleStatus[mod.id] ?? "LOCKED";
                  const checkpointGated = Boolean(mod.checkpointId) && data.checkpoints[mod.checkpointId as string] !== true;
                  return (
                    <ModuleListItem
                      key={mod.id}
                      id={mod.id}
                      order={mod.order}
                      title={mod.title}
                      status={status}
                      checkpointGated={checkpointGated}
                      checkpointId={mod.checkpointId}
                    />
                  );
                })}
            </div>
          </section>
        ))}
    </div>
  );
}
