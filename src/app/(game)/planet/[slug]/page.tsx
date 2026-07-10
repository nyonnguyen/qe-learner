import { getContentGraph } from "@/lib/content";
import { PlanetPageClient } from "./planet-page-client";

// Trang 1 hành tinh: danh sách Level → Module, mỗi module hiển thị đúng
// `ProgressStatus` thật (đọc từ GET /api/progress/state) — Phase 1.
// Server wrapper: `await params` (Next 15 convention) + lookup `planet` via
// `getContentGraph()` (server-only, touches `node:fs` — docs/DESIGN.md §17)
// rồi giao việc render/hooks (TanStack Query) cho client component.
export default async function PlanetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const planets = getContentGraph();
  const planet = planets.find((p) => p.slug === slug) ?? null;
  return <PlanetPageClient slug={slug} planet={planet} />;
}
