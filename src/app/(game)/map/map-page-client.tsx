"use client";

import type { Planet } from "@/schemas/content";
import { computePlanetMapNodes } from "@/lib/game";
import { useProgressState, type ProgressStateResponse } from "@/lib/api/progress-state";
import { PlanetMap } from "@/components/game/planet-map";

export interface MapPageClientProps {
  /** Looked up server-side (`page.tsx`) — `getContentGraph()` touches
   * `node:fs` (docs/DESIGN.md §17) and must never be called from a "use
   * client" component (breaks the client bundle). */
  planets: Planet[];
  /** Computed server-side (`page.tsx`, via `getProgressStateForUser`, in
   * parallel with `getContentGraph()`) and seeded into `useProgressState`'s
   * TanStack Query cache (docs/DESIGN.md §55.3) — skips the client-side
   * fetch-after-hydrate waterfall on first load. `null`/`undefined` (no
   * session found server-side, shouldn't normally happen since middleware
   * already guards this route) falls back to today's behavior: a normal
   * client-side fetch on mount. */
  initialProgressState?: ProgressStateResponse | null;
}

export function MapPageClient({ planets, initialProgressState }: MapPageClientProps) {
  const { data, isLoading, isError, error } = useProgressState(initialProgressState ?? undefined);

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6" aria-busy="true">
        <p className="text-muted-foreground">Đang tải bản đồ…</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-4" role="alert">
        <h1 className="font-heading text-2xl font-semibold">Bản đồ hành tinh</h1>
        <p className="text-destructive">
          Không tải được tiến độ: {error instanceof Error ? error.message : "lỗi không xác định"}
        </p>
      </div>
    );
  }

  const nodes = computePlanetMapNodes(planets, data.moduleStatus, data.moduleScore);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="silkscreen">Tổng quan lộ trình</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Bản đồ hành tinh</h1>
        <p className="text-ink-dim">
          Track {data.track ?? "chưa chọn"} — chọn 1 hành tinh để bắt đầu học. Hoàn thành 1 hành tinh thì đường quỹ
          đạo tới hành tinh kế tiếp sẽ có dòng điện chạy.
        </p>
      </header>
      <PlanetMap nodes={nodes} />
    </div>
  );
}
