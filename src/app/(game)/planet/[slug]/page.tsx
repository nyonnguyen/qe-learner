import { getContentGraph } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { PlanetPageClient } from "./planet-page-client";

// Trang 1 hành tinh: danh sách Level → Module, mỗi module hiển thị đúng
// `ProgressStatus` thật (đọc từ GET /api/progress/state) — Phase 1.
// Server wrapper: `await params` (Next 15 convention) + lookup `planet` via
// `getContentGraph()` (server-only, touches `node:fs` — docs/DESIGN.md §17)
// rồi giao việc render/hooks (TanStack Query) cho client component. `locale`
// (docs/DESIGN.md §51) read from the `qe-locale` cookie.
export default async function PlanetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const planets = getContentGraph(locale);
  const planet = planets.find((p) => p.slug === slug) ?? null;
  return <PlanetPageClient slug={slug} planet={planet} />;
}
