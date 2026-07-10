import { PlanetPageClient } from "./planet-page-client";

// Trang 1 hành tinh: danh sách Level → Module, mỗi module hiển thị đúng
// `ProgressStatus` thật (đọc từ GET /api/progress/state) — Phase 1.
// Server wrapper chỉ để `await params` (Next 15 convention) rồi giao việc
// fetch/lookup/render cho client component (cần hooks: TanStack Query).
export default async function PlanetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PlanetPageClient slug={slug} />;
}
