"use client";

import { getContentGraph } from "@/lib/content";
import { computePlanetMapNodes } from "@/lib/game";
import { useProgressState } from "@/lib/api/progress-state";
import { PlanetMap } from "@/components/game/planet-map";

// Bản đồ hành tinh (SVG + Framer Motion) — Phase 1.
// Always renders 6 planet nodes (docs/DESIGN.md §6.5) driven by REAL data:
// content graph structure (`getContentGraph()` — currently the 3-planet dev
// fixture, see src/content/__fixtures__/dev-content-graph.ts) merged with the
// real per-module unlock state from `GET /api/progress/state`.
export default function MapPage() {
  const { data, isLoading, isError, error } = useProgressState();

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

  const planets = getContentGraph();
  const nodes = computePlanetMapNodes(planets, data.moduleStatus);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold sm:text-3xl">Bản đồ hành tinh</h1>
        <p className="text-muted-foreground">
          Track {data.track ?? "chưa chọn"} — chọn 1 hành tinh để bắt đầu học. XP hiển thị ở thanh điều hướng phía
          trên.
        </p>
      </header>
      <PlanetMap nodes={nodes} />
    </div>
  );
}
