import { auth } from "@/lib/auth";
import { getContentGraph } from "@/lib/content";
import { getProgressStateForUser } from "@/lib/api/progress-state-server";
import { getRequestLocale } from "@/lib/i18n/server";
import { PlanetPageClient } from "./planet-page-client";

// Trang 1 hành tinh: danh sách Level → Module, mỗi module hiển thị đúng
// `ProgressStatus` thật (đọc từ GET /api/progress/state) — Phase 1.
// Server wrapper: `await params` (Next 15 convention) + lookup `planet` via
// `getContentGraph()` (server-only, touches `node:fs` — docs/DESIGN.md §17)
// rồi giao việc render/hooks (TanStack Query) cho client component. `locale`
// (docs/DESIGN.md §51) read from the `qe-locale` cookie.
//
// §55.3: also computes progress state HERE (server-side, in parallel with
// `getContentGraph()` via `Promise.all`) and passes it down as
// `initialProgressState` — same waterfall fix as `map/page.tsx`, see there
// for the `userId` fallback rationale.
export default async function PlanetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const session = await auth();
  const userId = session?.user?.id;

  const [planets, initialProgressState] = await Promise.all([
    getContentGraph(locale),
    userId ? getProgressStateForUser(userId) : Promise.resolve(null),
  ]);

  const planet = planets.find((p) => p.slug === slug) ?? null;
  return <PlanetPageClient slug={slug} planet={planet} initialProgressState={initialProgressState} />;
}
